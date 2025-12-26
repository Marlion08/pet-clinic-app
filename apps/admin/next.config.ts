import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: false,
  images: {
    unoptimized: true,
  },
  transpilePackages: [
    "@pet-clinic/ui",
    "@pet-clinic/firebase",
    "@pet-clinic/ai",
    "@pet-clinic/types",
    "@pet-clinic/utils",
    "@pet-clinic/i18n",
  ],
};

export default nextConfig;
