import type { NextConfig } from "next";

// The site everyone uses is this dev server, behind Cloudflare. Dev file names don't
// change when their contents do, and Cloudflare tells browsers to keep scripts for
// 4 hours, so a reload could run old code. Two fixes, both dev-only: keep Cloudflare
// from caching them, and give their URLs a new ?dpl= each time the server starts.
const dev = process.env.NODE_ENV === "development";
if (dev) process.env.LEO_DEV_BOOT ??= `dev-${Date.now().toString(36)}`; // child processes inherit it

const nextConfig: NextConfig = {
  ...(dev && {
    deploymentId: process.env.LEO_DEV_BOOT,
    headers: async () => [
      { source: "/_next/static/:path*", headers: [{ key: "Cloudflare-CDN-Cache-Control", value: "no-store" }] },
    ],
  }),

  // Allow the dev machine's LAN hostname so HMR works when testing on the
  // iPhone over the local network, plus the devbox public subdomain that
  // proxies in over HTTPS (Next 16 blocks cross-origin dev resources by
  // default, which wedges client hydration). Dev-only; no effect on production.
  allowedDevOrigins: [
    "janeway.local",
    "janeway.tail7f149.ts.net",
    "leo.waywardlane.com",
    // The headless Chrome container that renders the TRMNL screen.
    "host.docker.internal",
  ],

  // eo-client (+ its mDNS dep) talk to the EO frame server-side; don't bundle
  // them so their dynamic node:net / node:dgram imports work at runtime.
  serverExternalPackages: ["eo-client", "bonjour-service"],

  experimental: {
    // My Photos uploads full-resolution phone photos through a Server Action;
    // the default 1MB cap is far too small. The framed crop is tiny by contrast.
    serverActions: { bodySizeLimit: "25mb" },
  },
};

export default nextConfig;
