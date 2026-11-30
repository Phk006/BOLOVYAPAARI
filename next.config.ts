import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "/*": ["node_modules/next/dist/build/webpack/loaders/postcss-loader/**/*"],
  },
};

export default nextConfig;
