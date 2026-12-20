import { cacheLife } from "next/cache";

const REPO = "srunrotha604/API-Collaboration-Platform";
export const RELEASES_URL = `https://github.com/${REPO}/releases`;
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO}/releases/latest`;

export type DownloadKey =
  | "windows-exe"
  | "windows-msi"
  | "mac-arm"
  | "mac-intel"
  | "linux-appimage"
  | "linux-deb"
  | "linux-rpm";

export interface DownloadFile {
  name: string;
  url: string;
  sizeMb: number;
}

export interface DesktopRelease {
  version: string;
  publishedAt: string | null;
  notesUrl: string;
  files: Partial<Record<DownloadKey, DownloadFile>>;
}

// Matches the file names tauri-action uploads; .sig files never match because of the anchors.
const ASSET_PATTERNS: Record<DownloadKey, RegExp> = {
  "windows-exe": /_x64-setup\.exe$/,
  "windows-msi": /_x64_en-US\.msi$/,
  "mac-arm": /_aarch64\.dmg$/,
  "mac-intel": /_x64\.dmg$/,
  "linux-appimage": /_amd64\.AppImage$/,
  "linux-deb": /_amd64\.deb$/,
  "linux-rpm": /\.x86_64\.rpm$/,
};

interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface GitHubRelease {
  tag_name: string;
  html_url: string;
  published_at: string | null;
  assets: GitHubAsset[];
}

export async function getLatestDesktopRelease(): Promise<DesktopRelease | null> {
  "use cache";
  // Refresh every 5 minutes, and never serve links older than 15 minutes: with
  // the "hours" preset a quiet page kept handing out an old installer for up
  // to a day after a release. At most 12 GitHub API calls an hour (limit: 60).
  cacheLife({ stale: 300, revalidate: 300, expire: 900 });

  try {
    const res = await fetch(LATEST_RELEASE_API, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "apihub-download-page" },
    });
    if (!res.ok) return null;

    const release = (await res.json()) as GitHubRelease;
    const files: DesktopRelease["files"] = {};
    for (const [key, pattern] of Object.entries(ASSET_PATTERNS) as [DownloadKey, RegExp][]) {
      const asset = release.assets.find((a) => pattern.test(a.name));
      if (asset) {
        files[key] = {
          name: asset.name,
          url: asset.browser_download_url,
          sizeMb: Math.round((asset.size / 1_048_576) * 10) / 10,
        };
      }
    }

    return {
      version: release.tag_name.replace(/^desktop-v/, ""),
      publishedAt: release.published_at,
      notesUrl: release.html_url,
      files,
    };
  } catch {
    return null;
  }
}
