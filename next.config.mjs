import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  turbopack: {
    root: fileURLToPath(new URL('.', import.meta.url)),
  },
  // Files in /public are served with `max-age=0` by default, so every repeat
  // visit re-validates every poster, video, texture and 3D model. These names
  // are not content-hashed, so cache for a week and serve stale for a month
  // while re-checking in the background: a replaced file still shows up soon.
  async headers() {
    const media = 'public, max-age=604800, stale-while-revalidate=2592000';
    return [
      'images', 'posters', 'previews', 'videos', 'models', 'textures',
      'space', 'services', 'assets', 'ai', 'og', 'fonts', 'icons',
    ].map((dir) => ({
      source: `/${dir}/:path*`,
      headers: [{ key: 'Cache-Control', value: media }],
    }));
  },
  experimental: {
    // `next dev` / `next build` remind about security upgrades only
    agentUpgrade: 'security',
    // put each page's CSS in a <style> tag inside the HTML instead of
    // separate <link> files the browser must fetch before first paint
    inlineCss: true,
  },
};

export default {...nextConfig, images: {unoptimized: true}};
