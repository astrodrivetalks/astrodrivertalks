import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Development only: Firebase refuses real phone codes on localhost, so the site is also opened at http://127.0.0.1:3000.
  allowedDevOrigins: ["127.0.0.1"],
  // Development only: print every server-side API request (e.g. GET http://localhost:4000/...) in the terminal.
  logging: { fetches: { fullUrl: true } },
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
