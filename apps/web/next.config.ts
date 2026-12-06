import type { NextConfig } from "next";
import path from "path";

// Build the allowed connect-src origins from the configured API base URL.
// Both HTTP(S) and the matching WebSocket scheme are needed: SignalR opens a
// WebSocket after the HTTP handshake, so both schemes must appear in connect-src.
const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5072";

// Reject non-HTTPS API URLs in production builds to prevent accidental plaintext deployments.
if (
  process.env.NODE_ENV === "production" &&
  apiBase.startsWith("http://") &&
  !apiBase.includes("localhost") &&
  !apiBase.includes("127.0.0.1")
) {
  throw new Error(
    `NEXT_PUBLIC_API_URL must use HTTPS in production builds. Got: ${apiBase}\n` +
      "Set NEXT_PUBLIC_API_URL=https://your-api.example.com before running next build."
  );
}
const wsBase = apiBase.replace(/^http/, "ws");

// Content-Security-Policy
// ─ script-src 'unsafe-inline': Next.js injects inline scripts for hydration
//   and the theme-initialization script in layout.tsx uses dangerouslySetInnerHTML.
//   The long-term fix is nonce-based CSP wired through Next.js middleware; until
//   then, 'unsafe-inline' is documented as a known gap.
// ─ frame-ancestors 'none': equivalent to X-Frame-Options: DENY and takes
//   precedence in browsers that support CSP Level 2.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  `connect-src 'self' ${apiBase} ${wsBase}`,
  "img-src 'self' data:",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Monorepo: trace files from the repo root so shared packages are included.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@apihub/ui"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        // require.resolve gives an absolute path so Turbopack's worker doesn't
        // need to traverse node_modules directories itself — necessary in a
        // monorepo where the package lives in the workspace root node_modules.
        loaders: [require.resolve("@tailwindcss/turbopack")],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
    ];
  },
};

export default nextConfig;
