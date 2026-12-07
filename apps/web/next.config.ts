import { join } from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No server at runtime: every route prerenders to static HTML, so nginx
  // serves it as plain files (ops/nginx/, deployed by ops/deploy.sh).
  output: "export",
  experimental: {
    agentFeedback: true,
  },
  // cacheComponents and partialPrefetching were in the scaffold; both are
  // server-render features and PPR is rejected outright in export mode.
  // next/image would need a running server to optimise on request.
  // The whole point of this app is to build as a static export, so the
  // images ship as-is.
  images: { unoptimized: true },
  // The renderer is a workspace package shipped as TypeScript source.
  transpilePackages: ["@schoolwits/render"],
  turbopack: {
    // The npm workspace root: node_modules and packages/ live there.
    root: join(import.meta.dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
