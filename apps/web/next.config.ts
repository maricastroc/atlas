import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@atlas/core", "@atlas/domain"],
  reactStrictMode: true,
  devIndicators: false,
};

export default nextConfig;
