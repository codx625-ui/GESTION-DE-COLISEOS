import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5269/api";
let origenApi = "http://localhost:5269";
try {
  origenApi = new URL(apiUrl).origin;
} catch {
  // Mantener origen por defecto si la URL no es absoluta
}

const cspDirectivas = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev https://clerk.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.clerk.com https:",
  "font-src 'self' data:",
  `connect-src 'self' ${origenApi} https://*.clerk.accounts.dev https://api.clerk.com https://clerk-telemetry.com`,
  "frame-src 'self' https://challenges.cloudflare.com https://*.clerk.accounts.dev",
  "worker-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: {
    cpus: 1,
  },
  async headers() {
    const cabecerasBase = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=(), payment=()",
      },
      { key: "Content-Security-Policy", value: cspDirectivas },
    ];

    if (process.env.NODE_ENV === "production") {
      cabecerasBase.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }

    return [
      {
        source: "/:path*",
        headers: cabecerasBase,
      },
    ];
  },
};

export default nextConfig;
