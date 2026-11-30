import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker uses Next.js standalone output. Netlify's OpenNext adapter
  // manages its own server output, so don't force standalone there.
  ...(process.env.NETLIFY ? {} : { output: "standalone" as const }),
  outputFileTracingExcludes: {
    "/*": ["node_modules/next/dist/build/webpack/loaders/postcss-loader/**/*"],
  },
};

export default nextConfig;
