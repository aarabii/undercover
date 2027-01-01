import { defineConfig, fontProviders } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

const rawSiteUrl = process.env.PUBLIC_SITE_URL?.trim();
let siteUrl = 'http://localhost:4321';

if (rawSiteUrl) {
  try {
    const formatted = rawSiteUrl.startsWith('http://') || rawSiteUrl.startsWith('https://')
      ? rawSiteUrl
      : `https://${rawSiteUrl}`;
    const parsed = new URL(formatted);
    siteUrl = parsed.origin;
  } catch {
    siteUrl = 'http://localhost:4321';
  }
}

// Downloaded at build time and served from our own origin: the content
// security policy blocks third-party font hosts.
const googleFont = (name, cssVariable, weights, fallbacks) => ({
  provider: fontProviders.google(),
  name,
  cssVariable,
  weights,
  styles: ['normal'],
  subsets: ['latin'],
  fallbacks,
});

// https://astro.build/config
export default defineConfig({
  output: 'static',
  // It floats over the bottom of the page, where the game keeps its main buttons.
  devToolbar: { enabled: false },
  site: siteUrl,
  fonts: [
    googleFont('Archivo Black', '--ff-archivo-black', [400], ['system-ui', 'sans-serif']),
    googleFont('Public Sans', '--ff-public-sans', [400, 700, 900], ['system-ui', 'sans-serif']),
    googleFont('IBM Plex Mono', '--ff-plex-mono', [500, 700], ['Menlo', 'Consolas', 'monospace']),
  ],
  integrations: [
    react(),
    sitemap({
      filter: (page) => !page.includes('/play') && !page.includes('/r/'),
    }),
  ],
  vite: {
    // Lets a test build run beside a dev server without rewriting its dependency cache.
    cacheDir: process.env.VITE_CACHE_DIR || undefined,
    // The oldest browsers Tailwind 4 supports. Vite's own default drops the prefix that
    // frosted glass needs on iPhones before iOS 18.
    build: { cssTarget: ['chrome111', 'firefox128', 'safari16.4'] },
    plugins: [
      tailwindcss(),
      {
        name: 'vite-rewrite-r-to-play',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && /^\/r\/[a-zA-Z0-9]+/i.test(req.url)) {
              req.url = '/play';
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && /^\/r\/[a-zA-Z0-9]+/i.test(req.url)) {
              req.url = '/play';
            }
            next();
          });
        },
      },
    ],
  },
});

