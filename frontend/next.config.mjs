/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.SYNCDOC_NEXT_DIST_DIR || ".next",
  experimental: {
    typedRoutes: false
  }
};

export default nextConfig;
