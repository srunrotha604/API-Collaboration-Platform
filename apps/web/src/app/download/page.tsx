import type { Metadata } from "next";
import Link from "next/link";
import { ForceLightTheme } from "@/components/util/ForceLightTheme";
import {
  getLatestDesktopRelease,
  RELEASES_URL,
  type DesktopRelease,
  type DownloadKey,
} from "@/lib/desktop-release";
import { DownloadIcon, RecommendedDownload } from "./RecommendedDownload";

export const metadata: Metadata = {
  title: "Download APIHub Desktop",
  description: "Download the APIHub desktop app for Windows, macOS and Linux.",
};

const PLATFORMS: {
  name: string;
  requirement: string;
  options: { key: DownloadKey; label: string; hint: string }[];
}[] = [
  {
    name: "Windows",
    requirement: "Windows 10 or 11, 64-bit",
    options: [
      { key: "windows-exe", label: "Installer (.exe)", hint: "Recommended" },
      { key: "windows-msi", label: "MSI package (.msi)", hint: "For managed installs" },
    ],
  },
  {
    name: "macOS",
    requirement: "macOS 10.15 or later",
    options: [
      { key: "mac-arm", label: "Apple Silicon (.dmg)", hint: "M1 and newer" },
      { key: "mac-intel", label: "Intel (.dmg)", hint: "Older Intel Macs" },
    ],
  },
  {
    name: "Linux",
    requirement: "64-bit (x86_64)",
    options: [
      { key: "linux-appimage", label: "AppImage", hint: "Most distributions" },
      { key: "linux-deb", label: "Debian package (.deb)", hint: "Ubuntu, Debian" },
      { key: "linux-rpm", label: "RPM package (.rpm)", hint: "Fedora, RHEL, openSUSE" },
    ],
  },
];

function LogoIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  );
}

function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function PlatformCards({ release }: { release: DesktopRelease }) {
  return (
    <div className="dl-platforms">
      {PLATFORMS.map((platform) => (
        <div key={platform.name} className="dl-platform">
          <h3 className="dl-platform__name">{platform.name}</h3>
          <p className="dl-platform__req">{platform.requirement}</p>
          <ul className="dl-platform__list">
            {platform.options.map((option) => {
              const file = release.files[option.key];
              if (!file) return null;
              return (
                <li key={option.key}>
                  <a href={file.url} className="dl-file">
                    <span className="dl-file__text">
                      <span className="dl-file__label">{option.label}</span>
                      <span className="dl-file__hint">{option.hint} · {file.sizeMb} MB</span>
                    </span>
                    <DownloadIcon />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export default async function DownloadPage() {
  const release = await getLatestDesktopRelease();
  const published = formatDate(release?.publishedAt ?? null);

  return (
    <div>
      <ForceLightTheme />

      <nav className="lp-nav">
        <div className="lp-container lp-nav__inner">
          <Link href="/" className="lp-nav__brand">
            <div className="lp-nav__logo">
              <LogoIcon size={20} />
            </div>
            <span className="lp-nav__name">APIHub</span>
          </Link>
          <div className="lp-nav__links" />
          <div className="lp-nav__actions">
            <Link href="/login" className="lp-btn lp-btn--nav-ghost">Sign in</Link>
            <Link href="/register" className="lp-btn lp-btn--nav-primary">Get Started</Link>
          </div>
        </div>
      </nav>

      <section className="dl-hero">
        <div className="lp-container dl-hero__inner">
          <div className="lp-hero__eyebrow">
            <span className="lp-hero__eyebrow-dot" />
            APIHub Desktop
          </div>
          <h1 className="dl-hero__h1">Download APIHub</h1>
          <p className="dl-hero__sub">
            The full APIHub workspace as a desktop app, with offline caching
            and automatic updates. Free for Windows, macOS and Linux.
          </p>

          {release ? (
            <>
              <RecommendedDownload files={release.files} version={release.version} />
              <p className="dl-hero__release">
                Version {release.version}
                {published && <> · Released {published}</>}
                {" · "}
                <a href={release.notesUrl}>Release notes</a>
              </p>
            </>
          ) : (
            <div className="dl-reco">
              <a href={RELEASES_URL} className="lp-btn lp-btn--hero-primary">
                <DownloadIcon />
                Get the latest release on GitHub
              </a>
            </div>
          )}
        </div>
      </section>

      {release && (
        <section id="all-downloads" className="dl-section">
          <div className="lp-container">
            <div className="text-center mb-10">
              <p className="lp-section-eyebrow">All downloads</p>
              <h2 className="lp-section-h2">Choose your platform</h2>
            </div>
            <PlatformCards release={release} />
          </div>
        </section>
      )}

      <section className="dl-section dl-section--muted">
        <div className="lp-container">
          <div className="text-center mb-10">
            <p className="lp-section-eyebrow">First launch</p>
            <h2 className="lp-section-h2">Opening APIHub for the first time</h2>
            <p className="lp-section-sub">
              The installers aren&apos;t code-signed yet, so your system may ask you to confirm
              once. After that, APIHub opens normally and updates itself.
            </p>
          </div>
          <div className="dl-help">
            <div className="dl-help__card">
              <h3 className="dl-help__title">Windows</h3>
              <p>
                If SmartScreen shows <em>&ldquo;Windows protected your PC&rdquo;</em>, click{" "}
                <strong>More info</strong>, then <strong>Run anyway</strong>.
              </p>
            </div>
            <div className="dl-help__card">
              <h3 className="dl-help__title">macOS</h3>
              <p>
                Drag APIHub to Applications. If macOS says it can&apos;t be opened, go to{" "}
                <strong>System Settings → Privacy &amp; Security</strong> and click{" "}
                <strong>Open Anyway</strong>. If it says the app is damaged, run:
              </p>
              <code className="dl-help__code">xattr -cr /Applications/APIHub.app</code>
            </div>
            <div className="dl-help__card">
              <h3 className="dl-help__title">Linux</h3>
              <p>Make the AppImage executable, then run it:</p>
              <code className="dl-help__code">chmod +x APIHub_*_amd64.AppImage</code>
              <p>Or install a package:</p>
              <code className="dl-help__code">sudo apt install ./APIHub_*_amd64.deb</code>
              <code className="dl-help__code">sudo dnf install ./APIHub-*.x86_64.rpm</code>
            </div>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container flex items-center justify-between gap-5 flex-wrap">
          <Link href="/" className="flex items-center gap-2">
            <div className="lp-footer-logo">
              <LogoIcon size={14} />
            </div>
            <span className="text-sm font-semibold text-white/50">APIHub</span>
          </Link>
          <a href={RELEASES_URL} className="text-xs text-white/40 hover:text-white/70">
            All releases on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
