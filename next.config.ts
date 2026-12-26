import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Next.js writes inline scripts into prerendered pages, where a nonce is not
 * possible. The rest still stops scripts, requests and frames of other sites.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  // Cloudflare checks here that a visitor is a person.
  `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com${isDev ? " 'unsafe-eval'" : ""}`,
  "frame-src https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // No other site may show the app in a frame and trick someone into a click on "Allow".
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = {
  "Content-Security-Policy": contentSecurityPolicy,
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=63072000", // browsers ignore it without https
  "X-Content-Type-Options": "nosniff",
};

const nextConfig: NextConfig = {
  // `pnpm dev:phone` opens the app under the address of this computer.
  allowedDevOrigins: process.env.BETTER_AUTH_URL ? [new URL(process.env.BETTER_AUTH_URL).hostname] : [],
  headers: async () => [
    { source: "/:path*", headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })) },
  ],
  // The first address of the app. Nobody can sign in there any more, because the cookies and links belong to the new one.
  redirects: async () => [
    {
      source: "/:path*",
      has: [{ type: "host", value: "drillstack-app\\.vercel\\.app" }],
      destination: "https://drillstack.eonideas.hr/:path*",
      permanent: true,
    },
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
