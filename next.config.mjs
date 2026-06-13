/** @type {import('next').NextConfig} */
const nextConfig = {
  // 'standalone' produces a self-contained server build for the Docker image (Render deploy).
  output: "standalone",
  reactStrictMode: true,
};

export default nextConfig;
