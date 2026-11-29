import Link from "next/link";

export default function NotFound() {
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
      <h1 style={{ fontSize: "48px", fontWeight: 700, margin: 0, opacity: 0.15 }}>404</h1>
      <h2 style={{ fontSize: "20px", fontWeight: 600, margin: 0 }}>Page not found</h2>
      <p style={{ color: "#64748b", margin: 0, maxWidth: "36ch" }}>
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Link
        href="/"
        style={{
          marginTop: "8px",
          padding: "10px 20px",
          background: "#6366f1",
          color: "#fff",
          borderRadius: "8px",
          textDecoration: "none",
          fontSize: "14px",
          fontWeight: 600,
        }}
      >
        Go home
      </Link>
    </div>
  );
}
