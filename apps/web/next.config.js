/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Animated page changes. Browsers without support simply switch pages.
    viewTransition: true,
  },
};

export default nextConfig;
