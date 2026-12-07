import type { NextConfig } from "next";
import path from "path";
const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5072";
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
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@apihub/ui"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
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
