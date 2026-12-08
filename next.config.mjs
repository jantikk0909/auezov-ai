/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: '.next-auezov',
  serverExternalPackages: ['pg'],
  transpilePackages: ['three'],
  experimental: {
    webpackBuildWorker: false,
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [...(config.externals || []), 'node:sqlite'];
    }
    return config;
  },
};

export default nextConfig;
