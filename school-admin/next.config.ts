import type { NextConfig } from "next"

const apiTarget = process.env.API_PROXY_TARGET ?? "http://127.0.0.1:4000"

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [
      {
        source: "/staff-management",
        destination: "/teacher-management/directory",
        permanent: true,
      },
      {
        source: "/staff-management/:path*",
        destination: "/teacher-management/:path*",
        permanent: true,
      },
    ]
  },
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