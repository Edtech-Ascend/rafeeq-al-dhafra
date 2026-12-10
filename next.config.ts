import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Classic dynamic rendering: almost every screen depends on the visitor's
  // language cookie and live data, so Cache Components brings no benefit here.
  cacheComponents: false,
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "sharp"],
  // Demo screenshots and story videos are versioned with ?v=, so phones and the CDN may keep them for a year.
  async headers() {
    return [{ source: "/demo/:dir(features|media)/:path+", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
  // Profile photos are sent through a server action; they are shrunk on the server.
  experimental: { serverActions: { bodySizeLimit: "9mb" } },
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
