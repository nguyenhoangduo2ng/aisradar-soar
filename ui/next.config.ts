import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";
const backendUrl = (
  process.env.BACKEND_URL ||
  (isProduction ? "http://shuffle-backend:5001" : "http://127.0.0.1:5001")
).replace(/\/+$/, "");
const isDevelopment = !isProduction;

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendUrl}/api/v1/:path*`,
      },
      {
        source: "/api/v2/workflows/:id/executions",
        destination: `${backendUrl}/api/v2/workflows/:id/executions`,
      },
    ];
  },
  async headers() {
    const scriptPolicy = isDevelopment
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'";
    const policyHeader = isProduction
      ? "Content-Security-Policy"
      : "Content-Security-Policy-Report-Only";

    return [
      {
        source: "/:path*",
        headers: [
          {
            key: policyHeader,
            value: [
              "default-src 'self'",
              "connect-src 'self'",
              "frame-ancestors 'none'",
              scriptPolicy,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
