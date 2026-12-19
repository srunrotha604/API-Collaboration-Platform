"use client";

import { useEffect, useState } from "react";
import type { DesktopRelease, DownloadKey } from "@/lib/desktop-release";

type Detected =
  | { os: "windows" | "linux" | "mobile" | "unknown" }
  | { os: "mac"; arch: "arm" | "intel" | null };

interface UserAgentData {
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
}

async function detectSystem(): Promise<Detected> {
  const nav = navigator as Navigator & { userAgentData?: UserAgentData };
  const ua = nav.userAgent;
  const platform = nav.userAgentData?.platform ?? "";

  // iPadOS reports itself as a Mac; real Macs have no touch points.
  if (/Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) {
    return { os: "mobile" };
  }
  if (/Win/i.test(platform) || /Windows/.test(ua)) return { os: "windows" };
  if (/mac/i.test(platform) || /Macintosh|Mac OS X/.test(ua)) {
    // Only Chromium browsers expose the CPU type; Safari and Firefox report every Mac as Intel.
    let arch: "arm" | "intel" | null = null;
    try {
      const values = await nav.userAgentData?.getHighEntropyValues?.(["architecture"]);
      if (values?.architecture === "arm") arch = "arm";
      else if (values?.architecture === "x86") arch = "intel";
    } catch {
      arch = null;
    }
    return { os: "mac", arch };
  }
  if (/Linux/i.test(platform) || /Linux|X11/.test(ua)) return { os: "linux" };
  return { os: "unknown" };
}

interface Choice {
  key: DownloadKey;
  label: string;
  alternative?: { key: DownloadKey; text: string };
}

function choose(detected: Detected): Choice | null {
  switch (detected.os) {
    case "windows":
      return { key: "windows-exe", label: "Download for Windows" };
    case "mac":
      return detected.arch === "intel"
        ? { key: "mac-intel", label: "Download for Mac (Intel)", alternative: { key: "mac-arm", text: "Apple Silicon Mac? Get that version" } }
        : { key: "mac-arm", label: "Download for Mac (Apple Silicon)", alternative: { key: "mac-intel", text: "Intel Mac? Get the Intel version" } };
    case "linux":
      return { key: "linux-appimage", label: "Download for Linux (AppImage)" };
    default:
      return null;
  }
}

export function RecommendedDownload({ files, version }: { files: DesktopRelease["files"]; version: string }) {
  const [detected, setDetected] = useState<Detected | null>(null);

  useEffect(() => {
    let active = true;
    void detectSystem().then((result) => {
      if (active) setDetected(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const choice = detected ? choose(detected) : null;
  const file = choice ? files[choice.key] : undefined;
  const alternative = choice?.alternative ? files[choice.alternative.key] : undefined;

  if (!detected) {
    return <div className="dl-reco dl-reco--pending" aria-hidden="true" />;
  }

  if (!choice || !file) {
    return (
      <div className="dl-reco">
        <p className="dl-reco__note">
          {detected.os === "mobile"
            ? "APIHub Desktop runs on Windows, macOS and Linux. Open this page on your computer to download it."
            : "Pick your operating system below."}
        </p>
        <a href="#all-downloads" className="lp-btn lp-btn--hero-ghost">
          See all downloads <span aria-hidden="true">↓</span>
        </a>
      </div>
    );
  }

  const extension = file.name.slice(file.name.lastIndexOf("."));

  return (
    <div className="dl-reco">
      <a href={file.url} className="lp-btn lp-btn--hero-primary dl-reco__button">
        <DownloadIcon />
        {choice.label}
      </a>
      <p className="dl-reco__meta">
        Version {version} · {extension} · {file.sizeMb} MB
      </p>
      {alternative && choice.alternative && (
        <a href={alternative.url} className="dl-reco__alt">
          {choice.alternative.text}
        </a>
      )}
    </div>
  );
}

export function DownloadIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}
