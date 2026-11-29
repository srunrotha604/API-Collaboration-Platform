import { getName, getVersion } from "@tauri-apps/api/app";

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  architecture: string;
}

function detectPlatform(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("macintosh") || ua.includes("mac os")) return "macOS";
  if (ua.includes("windows")) return "Windows";
  if (ua.includes("linux")) return "Linux";
  return navigator.platform || "Unknown";
}

function detectArchitecture(): string {
  const ua = navigator.userAgent;
  // Apple Silicon Macs report as AppleWebKit without "Intel Mac"
  if (ua.includes("Mac") && !ua.includes("Intel Mac")) {
    return "ARM64 (Apple Silicon)";
  }
  if (ua.includes("Intel Mac")) return "x86_64 (Intel)";
  if (ua.includes("WOW64") || ua.includes("Win64") || ua.includes("x86_64")) {
    return "x86_64";
  }
  if (ua.includes("aarch64") || ua.includes("arm64")) return "ARM64";
  return navigator.platform || "Unknown";
}

class AppInfoService {
  private cached: AppInfo | null = null;

  async getAppInfo(): Promise<AppInfo> {
    if (this.cached) return this.cached;
    const [name, version] = await Promise.all([getName(), getVersion()]);
    this.cached = {
      name,
      version,
      platform: detectPlatform(),
      architecture: detectArchitecture(),
    };
    return this.cached;
  }
}

export const appInfoService = new AppInfoService();
