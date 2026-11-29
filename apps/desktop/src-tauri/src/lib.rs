mod commands {
    pub mod secure_storage;
}

use tauri::Manager;
use tauri_plugin_sql::{Builder as SqlBuilder, Migration, MigrationKind};

fn cache_migrations() -> Vec<Migration> {
    vec![
    Migration {
        version: 1,
        description: "create_cache_tables",
        kind: MigrationKind::Up,
        sql: r#"
CREATE TABLE IF NOT EXISTS cached_workspaces (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    synced_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cached_collections (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    synced_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cached_folders (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    collection_id TEXT NOT NULL,
    parent_folder_id TEXT,
    name TEXT NOT NULL,
    description TEXT,
    synced_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cached_requests_list (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    collection_id TEXT NOT NULL,
    folder_id TEXT,
    name TEXT NOT NULL,
    method TEXT NOT NULL,
    url TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    synced_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cached_requests_full (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    workspace_id TEXT NOT NULL,
    collection_id TEXT NOT NULL,
    folder_id TEXT,
    data TEXT NOT NULL,
    synced_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cache_meta (
    key TEXT NOT NULL,
    user_id TEXT NOT NULL,
    value TEXT NOT NULL,
    PRIMARY KEY (key, user_id)
);
        "#,
    },
    Migration {
        version: 2,
        description: "add_cache_indexes",
        kind: MigrationKind::Up,
        sql: r#"
CREATE INDEX IF NOT EXISTS idx_workspaces_user ON cached_workspaces(user_id);
CREATE INDEX IF NOT EXISTS idx_collections_user_ws ON cached_collections(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_folders_user_ws_col ON cached_folders(user_id, workspace_id, collection_id);
CREATE INDEX IF NOT EXISTS idx_requests_list_user_ws_col ON cached_requests_list(user_id, workspace_id, collection_id);
CREATE INDEX IF NOT EXISTS idx_requests_full_user_ws ON cached_requests_full(user_id, workspace_id);
CREATE INDEX IF NOT EXISTS idx_cache_meta_user ON cache_meta(user_id);
        "#,
    }]
}

// ── Path safety ───────────────────────────────────────────────────────────────

// Resolve `.` and `..` components without requiring the path to exist on disk.
fn normalize_path(path: &std::path::Path) -> std::path::PathBuf {
    let mut out = std::path::PathBuf::new();
    for component in path.components() {
        match component {
            std::path::Component::ParentDir => { out.pop(); }
            std::path::Component::CurDir    => {}
            c                               => out.push(c),
        }
    }
    out
}

// Reject any path that does not sit inside the application data directory.
// Using a normalised prefix check instead of canonicalize() so the check
// works for paths that do not exist yet (e.g. a backup about to be written).
fn validate_within_app_dir(path: &std::path::Path, app: &tauri::AppHandle) -> Result<(), String> {
    let app_data = app
        .path()
        .app_data_dir()
        .map_err(|_| "Unable to resolve application data directory".to_string())?;

    let norm_path    = normalize_path(path);
    let norm_allowed = normalize_path(&app_data);

    if !norm_path.starts_with(&norm_allowed) {
        return Err("Path is outside the application data directory".to_string());
    }
    Ok(())
}

// ── File / path commands ──────────────────────────────────────────────────────

#[derive(serde::Serialize)]
struct FileInfo {
    name: String,
    path: String,
    size_bytes: u64,
    modified_secs: u64,
}

#[tauri::command]
fn get_app_data_dir(app: tauri::AppHandle) -> Result<String, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|_| "Unable to resolve application data directory".to_string())
}

#[tauri::command]
fn ensure_dir(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    validate_within_app_dir(p, &app)?;
    std::fs::create_dir_all(p).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_file_info(app: tauri::AppHandle, path: String) -> Result<FileInfo, String> {
    let p = std::path::Path::new(&path);
    validate_within_app_dir(p, &app)?;
    if !p.exists() {
        return Err("File not found".to_string());
    }
    let meta = std::fs::metadata(p).map_err(|_| "Failed to read file metadata".to_string())?;
    let modified_secs = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);
    Ok(FileInfo {
        name: p.file_name().unwrap_or_default().to_string_lossy().to_string(),
        path,
        size_bytes: meta.len(),
        modified_secs,
    })
}

#[tauri::command]
fn list_backup_files(app: tauri::AppHandle, dir: String, ext: String) -> Result<Vec<FileInfo>, String> {
    let dir_path = std::path::Path::new(&dir);
    validate_within_app_dir(dir_path, &app)?;
    if !dir_path.exists() {
        return Ok(vec![]);
    }
    let mut files: Vec<FileInfo> = std::fs::read_dir(dir_path)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| {
            let entry = entry.ok()?;
            let path  = entry.path();
            if path.extension()?.to_str()? != ext.as_str() {
                return None;
            }
            let meta = entry.metadata().ok()?;
            let modified_secs = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_secs())
                .unwrap_or(0);
            Some(FileInfo {
                name: path.file_name()?.to_string_lossy().to_string(),
                path: path.to_string_lossy().to_string(),
                size_bytes: meta.len(),
                modified_secs,
            })
        })
        .collect();
    files.sort_by(|a, b| b.modified_secs.cmp(&a.modified_secs));
    Ok(files)
}

#[tauri::command]
fn copy_file_safe(app: tauri::AppHandle, src: String, dest: String) -> Result<(), String> {
    let src_path  = std::path::Path::new(&src);
    let dest_path = std::path::Path::new(&dest);
    validate_within_app_dir(src_path, &app)?;
    validate_within_app_dir(dest_path, &app)?;
    if dest_path.exists() {
        let preserve = format!("{}.pre_restore", dest);
        std::fs::copy(dest_path, &preserve)
            .map_err(|_| "Failed to preserve current database".to_string())?;
    }
    std::fs::copy(src_path, dest_path)
        .map_err(|_| "Failed to restore backup".to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_file(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let p = std::path::Path::new(&path);
    validate_within_app_dir(p, &app)?;
    std::fs::remove_file(p).map_err(|_| "Failed to delete file".to_string())
}

// Writes content to a file in the user's Downloads folder.
// The caller-supplied filename is reduced to its basename so that paths such as
// `../../.bashrc` or `/etc/cron.d/evil` cannot escape the Downloads directory.
#[tauri::command]
fn save_file(filename: String, content: String) -> Result<String, String> {
    let safe_name = std::path::Path::new(&filename)
        .file_name()
        .ok_or_else(|| "Invalid filename".to_string())?
        .to_string_lossy()
        .to_string();

    if safe_name.is_empty() {
        return Err("Filename must not be empty".to_string());
    }

    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .map_err(|_| "Could not determine home directory".to_string())?;

    let downloads = std::path::PathBuf::from(home).join("Downloads");
    std::fs::create_dir_all(&downloads).map_err(|e| e.to_string())?;

    let path = downloads.join(&safe_name);
    std::fs::write(&path, content.as_bytes()).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            SqlBuilder::default()
                .add_migrations("sqlite:apihub_cache.db", cache_migrations())
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            save_file,
            get_app_data_dir,
            ensure_dir,
            get_file_info,
            list_backup_files,
            copy_file_safe,
            delete_file,
            commands::secure_storage::save_refresh_token,
            commands::secure_storage::get_refresh_token,
            commands::secure_storage::delete_refresh_token,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
