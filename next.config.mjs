import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').Config} */
const nextConfig = {
  output: 'export',
  experimental: {
    turbopack: {
      root: __dirname,
    }
  },
  allowedDevOrigins: ['192.168.1.8'],
};

export default nextConfig;
