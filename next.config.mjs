/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // instrumentation.ts refuses production startup when SESSION_SECRET
    // or CERT_SECRET is missing/short/an example value.
    instrumentationHook: true,
  },
};
export default nextConfig;
