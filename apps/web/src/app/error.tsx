"use client";

import { useEffect } from "react";
import { extractErrorMessage } from "@/lib/errors";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  // Use extractErrorMessage so raw server internals are never shown to the user.
  const message = extractErrorMessage(error, "An unexpected error occurred. Please try again.");

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "16px",
      padding: "24px",
      textAlign: "center",
    }}>
      <h2 style={{ fontSize: "20px", fontWeight: 600, margin: 0 }}>Something went wrong</h2>
      <p style={{ color: "#64748b", margin: 0, maxWidth: "40ch" }}>{message}</p>
      <button
        onClick={reset}
        style={{
          marginTop: "8px",
          padding: "10px 20px",
          background: "#6366f1",
          color: "#fff",
          border: "none",
          borderRadius: "8px",
          fontSize: "14px",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        Try again
      </button>
    </div>
  );
}
