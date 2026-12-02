"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { workspaceInvitationService } from "@/lib/api";

type Phase = "loading" | "prompt" | "accepting" | "success" | "error";

function AcceptInvitationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const token = searchParams.get("token") ?? "";
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      setPhase("error");
      setErrorMsg("No invitation token found in the URL.");
      return;
    }

    if (!user) {
      // Persist the token in sessionStorage so we can redirect back after login
      try {
        sessionStorage.setItem("apihub:pending_invite_token", token);
      } catch { /* ignore */ }
      router.replace(`/login?redirect=${encodeURIComponent(`/accept-invitation?token=${token}`)}`);
      return;
    }

    setPhase("prompt");
  }, [authLoading, user, token, router]);

  async function handleAccept() {
    if (!token) return;
    setPhase("accepting");
    setErrorMsg(null);
    try {
      const result = await workspaceInvitationService.accept({ token });
      setWorkspaceId(result.workspaceId);
      setPhase("success");
      try { sessionStorage.removeItem("apihub:pending_invite_token"); } catch { /* ignore */ }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to accept invitation.";
      setErrorMsg(msg);
      setPhase("error");
    }
  }

  function handleDecline() {
    router.replace("/workspaces");
  }

  function handleGoToWorkspace() {
    router.replace("/workspaces");
  }

  if (phase === "loading") {
    return (
      <div style={containerStyle}>
        <div style={cardStyle}>
          <div style={spinnerStyle} />
          <p style={{ color: "#64748b", fontSize: "14px" }}>Verifying invitation…</p>
        </div>
      </div>
    );
  }

  if (phase === "success") {
    return (
      <div style={containerStyle}>
        <div style={cardStyle}>
          <div style={{ fontSize: "36px", marginBottom: "16px" }}>🎉</div>
          <h1 style={titleStyle}>You&apos;ve joined the workspace!</h1>
          <p style={descStyle}>You now have access to the workspace and its resources.</p>
          <button style={primaryBtnStyle} onClick={handleGoToWorkspace}>
            Go to workspace
          </button>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div style={containerStyle}>
        <div style={cardStyle}>
          <div style={{ fontSize: "36px", marginBottom: "16px" }}>⚠️</div>
          <h1 style={titleStyle}>Unable to accept invitation</h1>
          <p style={{ ...descStyle, color: "#dc2626" }}>{errorMsg}</p>
          <p style={{ ...descStyle, marginTop: "8px" }}>
            The invitation may have expired, already been used, or been revoked.
          </p>
          <button style={secondaryBtnStyle} onClick={() => router.replace("/workspaces")}>
            Go to workspaces
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: "36px", marginBottom: "16px" }}>✉️</div>
        <h1 style={titleStyle}>Workspace invitation</h1>
        <p style={descStyle}>
          You&apos;ve been invited to join a workspace on APIHub.
          Accept the invitation to get access to its collections, environments, and team.
        </p>
        <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
          <button
            style={primaryBtnStyle}
            onClick={() => void handleAccept()}
            disabled={phase === "accepting"}
          >
            {phase === "accepting" ? "Accepting…" : "Accept invitation"}
          </button>
          <button
            style={secondaryBtnStyle}
            onClick={handleDecline}
            disabled={phase === "accepting"}
          >
            Decline
          </button>
        </div>
        {workspaceId}
      </div>
    </div>
  );
}

// ── Inline styles (no CSS file needed for a simple one-off page) ────────────

const containerStyle: React.CSSProperties = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "16px",
  background: "var(--page-bg, #f8fafc)",
};

const cardStyle: React.CSSProperties = {
  background: "var(--card-bg, #fff)",
  borderRadius: "20px",
  padding: "48px 40px",
  width: "100%",
  maxWidth: "480px",
  boxShadow: "0 4px 32px rgba(0,0,0,0.08)",
  textAlign: "center",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
};

const titleStyle: React.CSSProperties = {
  margin: "0 0 12px",
  fontSize: "22px",
  fontWeight: 700,
  color: "#0f172a",
};

const descStyle: React.CSSProperties = {
  margin: 0,
  fontSize: "14px",
  color: "#64748b",
  lineHeight: 1.6,
  maxWidth: "360px",
};

const primaryBtnStyle: React.CSSProperties = {
  padding: "11px 24px",
  background: "#6366f1",
  color: "#fff",
  border: "none",
  borderRadius: "10px",
  fontSize: "14px",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtnStyle: React.CSSProperties = {
  padding: "11px 24px",
  background: "transparent",
  color: "#64748b",
  border: "1px solid #e2e8f0",
  borderRadius: "10px",
  fontSize: "14px",
  cursor: "pointer",
};

const spinnerStyle: React.CSSProperties = {
  width: "32px",
  height: "32px",
  border: "3px solid #e2e8f0",
  borderTopColor: "#6366f1",
  borderRadius: "50%",
  animation: "spin 0.7s linear infinite",
  marginBottom: "16px",
};

export default function AcceptInvitationPage() {
  return (
    <Suspense>
      <AcceptInvitationContent />
    </Suspense>
  );
}
