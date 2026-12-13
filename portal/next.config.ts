import type { NextConfig } from "next"

const apiTarget = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  // Socket.IO polling uses `/socket.io/?…`; Next must not 308-strip the slash before the proxy rewrite.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/socket.io",
          destination: `${apiTarget}/socket.io/`,
        },
        {
          source: "/socket.io/:path*",
          destination: `${apiTarget}/socket.io/:path*`,
        },
      ],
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
