/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep the FFmpeg static binary external so its file path resolves at runtime
  // instead of being bundled/relocated by the server compiler.
  serverExternalPackages: ['ffmpeg-static'],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
