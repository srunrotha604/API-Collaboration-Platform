use keyring::Entry;

const SERVICE: &str = "com.apihub.desktop";
const ACCOUNT: &str = "refresh-token";

#[tauri::command]
pub fn save_refresh_token(token: String) -> Result<(), String> {
    let entry = Entry::new(SERVICE, ACCOUNT)
        .map_err(|e| e.to_string())?;

    entry
        .set_password(&token)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_refresh_token() -> Result<Option<String>, String> {
    let entry = Entry::new(SERVICE, ACCOUNT)
        .map_err(|e| e.to_string())?;

    match entry.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
pub fn delete_refresh_token() -> Result<(), String> {
    let entry = Entry::new(SERVICE, ACCOUNT)
        .map_err(|e| e.to_string())?;

    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}
