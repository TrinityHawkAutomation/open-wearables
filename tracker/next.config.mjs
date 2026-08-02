/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image keeps node_modules and runs `next start`, so the minimal
  // standalone bundle isn't used — and mixing it with `next start` warns.
  reactStrictMode: true,
};

export default nextConfig;
