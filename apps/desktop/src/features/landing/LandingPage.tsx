import { useEffect } from "react";
import { applyTheme } from "../../lib/theme-manager";
import { loadSettings } from "../../settings/settings.storage";
import "./LandingPage.css";

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

/* ── App UI mockup ─────────────────────────────────────────── */
function AppMockup() {
  const navItems = ["Overview", "Collections", "Environments", "History", "Members"];
  const tabs = ["Params", "Headers", "Body", "Auth"];

  return (
    <div className="mock-window">
      <div className="mock-titlebar">
        <div className="mock-dots">
          <span className="mock-dot mock-dot--r" />
          <span className="mock-dot mock-dot--y" />
          <span className="mock-dot mock-dot--g" />
        </div>
        <span className="mock-titlebar__label">APIHub — Collections</span>
      </div>

      <div className="mock-body">
        {/* Sidebar */}
        <div className="mock-sidebar">
          <div className="mock-sidebar__logo">AH</div>
          <div className="mock-sidebar__ws">
            <span className="mock-sidebar__ws-label">Workspace</span>
            <span className="mock-sidebar__ws-name">Acme API ▾</span>
          </div>
          <div className="mock-divider" />
          {navItems.map((item, i) => (
            <div key={item} className={`mock-nav ${i === 1 ? "mock-nav--active" : ""}`}>
              {item}
            </div>
          ))}
        </div>

        {/* Main panel */}
        <div className="mock-main">
          <div className="mock-request-bar">
            <span className="mock-method">GET</span>
            <div className="mock-url">https://api.acme.com/v1/users</div>
            <div className="mock-send">Send</div>
          </div>

          <div className="mock-tabs-row">
            {tabs.map((t, i) => (
              <span key={t} className={`mock-tab ${i === 0 ? "mock-tab--active" : ""}`}>{t}</span>
            ))}
          </div>

          <div className="mock-response">
            <div className="mock-status-row">
              <span className="mock-ok">● 200 OK</span>
              <span className="mock-meta">142ms · 1.8 KB</span>
            </div>
            <pre className="mock-code">{`{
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

/* ── Feature card data ─────────────────────────────────────── */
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
    title: "Ship together",
    desc: "Review request history, share environments, and iterate on every endpoint as a team.",
  },
];

/* ── Main component ────────────────────────────────────────── */
export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  useEffect(() => {
    applyTheme("light");
    return () => applyTheme(loadSettings().appearance.theme);
  }, []);

  return (
    <div className="lp">

      {/* NAV */}
      <nav className="lp-nav">
        <div className="lp-container lp-nav__inner">
          <div className="lp-nav__brand">
            <div className="lp-nav__logo-mark">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z"/>
                <path d="M2 17l10 5 10-5"/>
                <path d="M2 12l10 5 10-5"/>
              </svg>
            </div>
            <span className="lp-nav__brand-name">APIHub</span>
          </div>

          <div className="lp-nav__links">
            <span>Features</span>
            <span>Team</span>
            <span>Docs</span>
          </div>

          <div className="lp-nav__actions">
            <button className="lp-btn lp-btn--ghost" onClick={onSignIn}>Sign in</button>
            <button className="lp-btn lp-btn--primary" onClick={onGetStarted}>Get Started</button>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="lp-hero">
        <div className="lp-hero__glow" aria-hidden />
        <div className="lp-hero__grid" aria-hidden />

        <div className="lp-container lp-hero__inner">
          <div className="lp-hero__text">
            <div className="lp-hero__eyebrow">
              <span className="lp-hero__eyebrow-dot" />
              API Collaboration Platform
            </div>
            <h1 className="lp-hero__h1">
              The API workspace<br />built for teams
            </h1>
            <p className="lp-hero__sub">
              Design, test, and collaborate on APIs — all in one place. Shared collections,
              scoped environments, and full request history for every engineer on your team.
            </p>
            <div className="lp-hero__cta">
              <button className="lp-btn lp-btn--hero-primary" onClick={onGetStarted}>
                Get Started Free
              </button>
              <button className="lp-btn lp-btn--hero-ghost" onClick={onSignIn}>
                Sign in <span aria-hidden="true">→</span>
              </button>
            </div>
            <p className="lp-hero__footnote">Free to start · No credit card required</p>
          </div>

          <div className="lp-hero__mockup-wrap">
            <div className="lp-hero__mockup-glow" aria-hidden />
            <AppMockup />
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="lp-features">
        <div className="lp-container">
          <div className="lp-section-header">
            <p className="lp-section-eyebrow">Platform features</p>
            <h2 className="lp-section-h2">Everything your team needs</h2>
            <p className="lp-section-sub">
              One workspace for the full API lifecycle — from first request to production.
            </p>
          </div>

          <div className="lp-features__grid">
            {FEATURES.map((f) => (
              <div key={f.title} className="lp-feature-card">
                <div className="lp-feature-card__icon"
                  style={{ background: f.bg, color: f.color }}>
                  {f.icon}
                </div>
                <h3 className="lp-feature-card__title">{f.title}</h3>
                <p className="lp-feature-card__desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="lp-how">
        <div className="lp-container">
          <div className="lp-section-header">
            <p className="lp-section-eyebrow">How it works</p>
            <h2 className="lp-section-h2">Up and running in minutes</h2>
          </div>

          <div className="lp-how__steps">
            {STEPS.map((s, i) => (
              <div key={i} className="lp-step">
                <div className="lp-step__num">{s.n}</div>
                <h3 className="lp-step__title">{s.title}</h3>
                <p className="lp-step__desc">{s.desc}</p>
                {i < STEPS.length - 1 && <div className="lp-step__connector" aria-hidden />}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="lp-bottom-cta">
        <div className="lp-bottom-cta__glow" aria-hidden />
        <div className="lp-container lp-bottom-cta__inner">
          <h2 className="lp-bottom-cta__h2">
            Start collaborating on APIs today
          </h2>
          <p className="lp-bottom-cta__sub">
            Free to get started. Invite your whole team.
          </p>
          <div className="lp-bottom-cta__actions">
            <button className="lp-btn lp-btn--hero-primary" onClick={onGetStarted}>
              Create free account
            </button>
            <button className="lp-btn lp-btn--hero-ghost" onClick={onSignIn}>
              Sign in
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="lp-footer">
        <div className="lp-container lp-footer__inner">
          <div className="lp-footer__brand">
            <div className="lp-footer__logo-mark">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2L2 7l10 5 10-5-10-5z"/>
                <path d="M2 17l10 5 10-5"/>
                <path d="M2 12l10 5 10-5"/>
              </svg>
            </div>
            <span>APIHub</span>
          </div>
          <span className="lp-footer__copy">
            © {new Date().getFullYear()} APIHub. All rights reserved.
          </span>
        </div>
      </footer>

    </div>
  );
}
