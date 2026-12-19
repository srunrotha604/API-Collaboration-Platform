import Link from "next/link";
import { ForceLightTheme } from "@/components/util/ForceLightTheme";

/* ── Inline SVG icons ──────────────────────────────────────── */
function LogoIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z"/>
      <path d="M2 17l10 5 10-5"/>
      <path d="M2 12l10 5 10-5"/>
    </svg>
  );
}

/* ── App UI mockup ─────────────────────────────────────────── */
function AppMockup() {
  const navItems = ["Overview", "Collections", "Environments", "History", "Members"];
  const tabs = ["Params", "Headers", "Body", "Auth"];

  return (
    <div className="mock-window">
      <div className="mock-titlebar">
        <div className="mock-dots">
          <span className="mock-dot mock-dot-r" />
          <span className="mock-dot mock-dot-y" />
          <span className="mock-dot mock-dot-g" />
        </div>
        <span className="mock-titlebar-label">APIHub — Collections</span>
      </div>

      <div className="mock-body">
        <div className="mock-sidebar">
          <div className="mock-sidebar-logo">AH</div>
          <div className="mock-ws-label">Workspace</div>
          <div className="mock-ws-name">Acme API ▾</div>
          <div className="mock-divider" />
          {navItems.map((item, i) => (
            <div key={item} className={`mock-nav-item${i === 1 ? " mock-nav-active" : ""}`}>
              {item}
            </div>
          ))}
        </div>

        <div className="mock-main">
          <div className="mock-req-bar">
            <span className="mock-method">GET</span>
            <div className="mock-url-bar">https://api.acme.com/v1/users</div>
            <div className="mock-send-btn">Send</div>
          </div>

          <div className="mock-tabs-row">
            {tabs.map((t, i) => (
              <span key={t} className={`mock-tab${i === 0 ? " mock-tab-active" : ""}`}>{t}</span>
            ))}
          </div>

          <div className="mock-response-area">
            <div className="mock-status-row">
              <span className="mock-ok">● 200 OK</span>
              <span className="mock-meta">142ms · 1.8 KB</span>
            </div>
            <pre className="mock-code-block">{`{
  "data": [
    {
      "id": 1,
      "name": "Alice Chen",
      "role": "admin"
    },
    {
      "id": 2,
      "name": "Bob Kim",
      "role": "member"
    }
  ]
}`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Feature data ──────────────────────────────────────────── */
const FEATURES = [
  {
    title: "Collections",
    desc: "Organize API requests into nested folders with descriptions, variables, and sharing controls.",
    color: "#6366f1",
    bg: "rgba(99,102,241,0.12)",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
      </svg>
    ),
  },
  {
    title: "Environments",
    desc: "Switch instantly between development, staging, and production with scoped variables.",
    color: "#10b981",
    bg: "rgba(16,185,129,0.12)",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/>
      </svg>
    ),
  },
  {
    title: "Team Collaboration",
    desc: "Invite your team to shared workspaces. Work together on the same collections in real time.",
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.12)",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
    ),
  },
  {
    title: "Request History",
    desc: "Every request and response is automatically logged. Replay, debug, and audit with one click.",
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.12)",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
      </svg>
    ),
  },
];

/* ── Steps data ────────────────────────────────────────────── */
const STEPS = [
  {
    n: "01",
    title: "Create a workspace",
    desc: "Set up your team workspace in seconds. Name it, slug it, and invite collaborators right away.",
  },
  {
    n: "02",
    title: "Build your collections",
    desc: "Organize API requests into nested folders. Add variables, descriptions, and environment configs.",
  },
  {
    n: "03",
    title: "Ship as a team",
    desc: "Review history together, share environments, and iterate faster on every API endpoint.",
  },
];

/* ── Page ──────────────────────────────────────────────────── */
export default function HomePage() {
  return (
    <div>
      <ForceLightTheme />

      {/* NAV */}
      <nav className="lp-nav">
        <div className="lp-container lp-nav__inner">
          <Link href="/" className="lp-nav__brand">
            <div className="lp-nav__logo">
              <LogoIcon size={20} />
            </div>
            <span className="lp-nav__name">APIHub</span>
          </Link>

          <div className="lp-nav__links">
            <a href="#features">Features</a>
            <a href="#team">Team</a>
            <a href="#docs">Docs</a>
            <Link href="/download">Download</Link>
          </div>

          <div className="lp-nav__actions">
            <Link href="/login" className="lp-btn lp-btn--nav-ghost">Sign in</Link>
            <Link href="/register" className="lp-btn lp-btn--nav-primary">Get Started</Link>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="lp-hero">
        <div className="lp-hero__glow" aria-hidden="true" />
        <div className="lp-hero__dots" aria-hidden="true" />

        <div className="lp-container lp-hero__inner">
          {/* Text column */}
          <div className="flex flex-col gap-5">
            <div className="lp-hero__eyebrow">
              <span className="lp-hero__eyebrow-dot" />
              API Collaboration Platform
            </div>

            <h1 className="lp-hero__h1">
              The API workspace<br />built for teams
            </h1>

            <p className="lp-hero__sub">
              Design, test, and collaborate on APIs — all in one place.
              Shared collections, scoped environments, and full request history
              for every engineer on your team.
            </p>

            <div className="lp-hero__cta">
              <Link href="/register" className="lp-btn lp-btn--hero-primary">
                Get Started Free
              </Link>
              <Link href="/login" className="lp-btn lp-btn--hero-ghost">
                Sign in <span aria-hidden="true">→</span>
              </Link>
            </div>

            <p className="lp-hero__footnote">Free to start · No credit card required</p>
          </div>

          {/* Mockup column */}
          <div className="lp-hero__mockup-side">
            <div className="lp-hero__mockup-glow" aria-hidden="true" />
            <AppMockup />
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="lp-features">
        <div className="lp-container">
          <div className="text-center mb-14">
            <p className="lp-section-eyebrow">Platform features</p>
            <h2 className="lp-section-h2">Everything your team needs</h2>
            <p className="lp-section-sub">
              One workspace for the full API lifecycle — from first request to production.
            </p>
          </div>

          <div className="lp-features-grid">
            {FEATURES.map((f) => (
              <div key={f.title} className="lp-feature-card">
                <div className="lp-feature-icon" style={{ background: f.bg, color: f.color }}>
                  {f.icon}
                </div>
                <h3 className="lp-feature-title">{f.title}</h3>
                <p className="lp-feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="team" className="lp-how">
        <div className="lp-container">
          <div className="text-center mb-14">
            <p className="lp-section-eyebrow">How it works</p>
            <h2 className="lp-section-h2">Up and running in minutes</h2>
          </div>

          <div className="lp-steps-grid">
            {STEPS.map((s) => (
              <div key={s.n}>
                <div className="lp-step-num">{s.n}</div>
                <h3 className="lp-step-title">{s.title}</h3>
                <p className="lp-step-desc">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DOCS */}
      <section id="docs" className="lp-docs">
        <div className="lp-container">
          <div className="text-center mb-10">
            <p className="lp-section-eyebrow">Documentation</p>
            <h2 className="lp-section-h2">Get up to speed fast</h2>
            <p className="lp-section-sub">
              Everything you need to integrate, automate, and extend APIHub for your team.
            </p>
          </div>
          <div className="lp-docs-grid">
            <div className="lp-doc-card">
              <h3 className="lp-doc-card__title">Quick Start</h3>
              <p className="lp-doc-card__desc">Create a workspace, build your first collection, and send your first request in under five minutes.</p>
            </div>
            <div className="lp-doc-card">
              <h3 className="lp-doc-card__title">Environments &amp; Variables</h3>
              <p className="lp-doc-card__desc">Learn how to scope variables across dev, staging, and production environments without duplicating requests.</p>
            </div>
            <div className="lp-doc-card">
              <h3 className="lp-doc-card__title">Team &amp; Permissions</h3>
              <p className="lp-doc-card__desc">Invite collaborators, manage workspace roles, and control who can edit, view, or share collections.</p>
            </div>
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="lp-cta-section">
        <div className="lp-cta-glow" aria-hidden="true" />
        <div className="lp-container relative z-10 flex flex-col items-center gap-5">
          <h2 className="lp-cta-h2">
            Start collaborating on APIs today
          </h2>
          <p className="lp-cta-sub">Free to get started. Invite your whole team.</p>
          <div className="flex flex-wrap gap-3 justify-center mt-2">
            <Link href="/register" className="lp-btn lp-btn--hero-primary">
              Create free account
            </Link>
            <Link href="/download" className="lp-btn lp-btn--hero-ghost">
              Download desktop app
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="lp-footer">
        <div className="lp-container flex items-center justify-between gap-5 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="lp-footer-logo">
              <LogoIcon size={14} />
            </div>
            <span className="text-sm font-semibold text-white/50">APIHub</span>
          </div>
          <span className="text-xs text-white/25">
            © 2026 APIHub. All rights reserved.
          </span>
        </div>
      </footer>

    </div>
  );
}
