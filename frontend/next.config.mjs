/** @type {import('next').NextConfig} */
const API_ORIGIN = process.env.API_ORIGIN || "http://127.0.0.1:4000";

const nextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_ORIGIN}/api/:path*`
      },
      {
        source: "/r/:path*",
        destination: `${API_ORIGIN}/r/:path*`
      },
      {
        source: "/c/:path*",
        destination: `${API_ORIGIN}/r/:path*`
      },
      {
        source: "/demo-post/:path*",
        destination: `${API_ORIGIN}/demo-post/:path*`
      },
      {
        source: "/health",
        destination: `${API_ORIGIN}/health`
      }
    ];
  }
};

export default nextConfig;
