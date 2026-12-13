import type { NextConfig } from "next"

const apiTarget = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  async rewrites() {
    return {
      afterFiles: [
        {
          source: "/api/v1/:path*",
          destination: `${apiTarget}/v1/:path*`,
        },
      ],
    }
  },
}

export default nextConfig