/**
 * Next.js Configuration
 * Determines how to build the application
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  // Enable standalone output for Docker deployment
  output: "standalone",

  // Options that were previously under experimental
  skipMiddlewareUrlNormalize: true,
  skipTrailingSlashRedirect: true,
};

module.exports = nextConfig;
