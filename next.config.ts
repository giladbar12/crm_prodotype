import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // PDFs are stored as base64 data URLs until Supabase Storage is wired up.
      // Base64 adds ~33% overhead, so a 15 MB PDF arrives as ~20 MB.
      // Lower this limit once real file storage is in place.
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
