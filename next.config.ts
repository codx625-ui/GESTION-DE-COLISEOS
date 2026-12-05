import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5269/api";
let origenApi = "http://localhost:5269";
try {
  origenApi = new URL(apiUrl).origin;
} catch {
  // Mantener origen por defecto si la URL no es absoluta
}

const esProduccion = process.env.NODE_ENV === "production";

const cspDirectivas = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${esProduccion ? "" : " 'unsafe-eval'"} https://*.clerk.accounts.dev https://*.clerk.com https://clerk.com https://*.protect.clerk.com https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.clerk.com https:",
  "font-src 'self' data:",
  `connect-src 'self' ${origenApi} https://*.clerk.accounts.dev https://*.clerk.com https://api.clerk.com https://img.clerk.com https://*.protect.clerk.com:* https://challenges.cloudflare.com https://clerk-telemetry.com https://*.clerk-telemetry.com`,
  "frame-src 'self' https://challenges.cloudflare.com https://*.clerk.accounts.dev https://*.clerk.com https://*.protect.clerk.com",
  "worker-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: {
    cpus: 1,
  },
  async redirects() {
    return [
      {
        source: "/inscripcion",
        destination: "/inscripcion-y-balanza",
        permanent: true,
      },
      {
        source: "/cotejo",
        destination: "/emparejamientos",
        permanent: true,
      },
      {
        source: "/ruedo",
        destination: "/juez-de-ruedo",
        permanent: true,
      },
      {
        source: "/liquidacion",
        destination: "/tesoreria",
        permanent: true,
      },
      {
        source: "/tv",
        destination: "/pantalla-tv",
        permanent: true,
      },
      {
        source: "/tv/:codigoPublico",
        destination: "/pantalla-tv/:codigoPublico",
        permanent: true,
      },
    ];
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
