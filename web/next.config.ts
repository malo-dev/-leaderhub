import path from "node:path";
import type { NextConfig } from "next";

// ONLINE ONLY — the address of the deployed API (e.g. https://xxx.onrender.com).
// The browser then calls /api/... on the web site itself and Next.js forwards
// the request to the API. Seen from the browser everything comes from ONE
// address, so the session cookie works (two different sites would lose it).
const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Hides the round Next.js badge that covers the bottom of the sidebar.
  devIndicators: false,
  // This folder is the root of the web app (the API lives in the parent folder).
  turbopack: { root: path.resolve(".") },

  async rewrites() {
    if (!apiProxyTarget) return [];
    return [{ source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` }];
  },
};

export default nextConfig;
