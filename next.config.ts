import type { NextConfig } from "next";

// Hosts that proxy the dev server (GitHub Codespaces port forwarding).
const FORWARDED_HOSTS = ["*.app.github.dev", "*.preview.app.github.dev"];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@react-pdf/renderer"],
  allowedDevOrigins: FORWARDED_HOSTS,
  experimental: {
    serverActions: { allowedOrigins: ["localhost:3000", ...FORWARDED_HOSTS] },
  },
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
