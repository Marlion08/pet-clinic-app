import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  trailingSlash: false,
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
