import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { readServerConfig } from "./server/config/env";

const settings = readServerConfig(process.env);
const localOrigin = process.env.NODE_ENV === "development" && process.env.STUDYTRACK_LOCAL_DEVELOPMENT === "1"
  ? settings.appUrl?.replace(/\/$/, "") : undefined;
const hostedCsp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data:", "object-src 'none'",
  "base-uri 'self'", "frame-ancestors 'none'", "form-action 'self'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  ...(settings.hostedMvp ? {
    async headers() {
      return [
        { source: "/:path*", headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ] },
        { source: "/((?!profile/avatar(?:/|$)).*)", headers: [{ key: "Content-Security-Policy", value: hostedCsp }] },
      ];
    },
  } : {}),
  ...(localOrigin ? {
    async redirects() {
      return [{
        source: "/:path*", has: [{ type: "host", value: "localhost" }],
        destination: localOrigin + "/:path*", permanent: false,
      }];
    },
  } : {}),
  experimental: { serverActions: { bodySizeLimit: "2.1mb" } },
  logging: { incomingRequests: { ignore: [/^\/google-callback(?:[?\s]|$)/] } },
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
  },
};

export default config;
