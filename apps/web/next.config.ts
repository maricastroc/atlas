import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@atlas/core"],
  reactStrictMode: true,
  devIndicators: false,
};

export default nextConfig;
