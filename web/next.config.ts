import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The installed app opens /account for a newer version (crates/model/src/update.rs).
  redirects: async () => [{ source: "/account", destination: "/#download", permanent: false }],
};

export default nextConfig;
