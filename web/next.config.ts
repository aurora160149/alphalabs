import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** 避免 Turbopack 将 Prisma / pg 打进路由包，导致 dev 下偶发 503、Client 与 schema 不一致 */
  serverExternalPackages: ["@prisma/client", "prisma", "@prisma/adapter-pg", "pg"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
