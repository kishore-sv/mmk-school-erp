import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/platform/public-admissions", destination: "/admissions-website", permanent: false },
      { source: "/platform/mobile-app", destination: "/mobile-app", permanent: false },
      {
        source: "/brochure.pdf",
        destination: "/mmk-school-erp-brochure.pdf",
        permanent: true,
      },
    ]
  },
  experimental: {
    agentFeedback: true,
    externalDir: true,
  },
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
