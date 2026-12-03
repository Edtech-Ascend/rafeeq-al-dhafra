import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Classic dynamic rendering: almost every screen depends on the visitor's
  // language cookie and live data, so Cache Components brings no benefit here.
  cacheComponents: false,
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "sharp"],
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
