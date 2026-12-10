import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

const dosportsProxyTarget = 'https://www.dosportsglobal.com';

const dosportsProxyEntry = {
  target: dosportsProxyTarget,
  changeOrigin: true,
  cookieDomainRewrite: '',
  configure: (proxy) => {
    proxy.on('proxyRes', (proxyRes) => {
      const setCookie = proxyRes.headers['set-cookie'];
      if (Array.isArray(setCookie)) {
        proxyRes.headers['set-cookie'] = setCookie.map((c) =>
          c.replace(/;\s*Secure/gi, '').replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
        );
      }
    });
  },
};

const dosportsPaths = [
  '/_next',
  '/_vercel',
  '/dosports.png',
  '/api/public',
  '/api/auth',
  '/api/association',
  '/api/individual',
  '/api/verify',
  '/api/broadcast',
  '/api/help',
  '/api/locale',
  '/event',
  '/events',
  '/create-association',
  '/form',
  '/individual',
  '/association',
  '/associations',
  '/dashboard',
  '/org',
  '/profile',
  '/onboarding',
  '/my-registrations',
  '/signup',
  '/forgot-password',
  '/recovery',
];

const dosportsProxyConfig = Object.fromEntries(
  dosportsPaths.map((p) => [p, dosportsProxyEntry])
);

export default defineConfig({
  plugins: [
    tailwindcss(),
  ],
  server: {
    proxy: {
      ...dosportsProxyConfig,
      '/login': {
        ...dosportsProxyEntry,
        bypass: (req) => {
          const isDosportsLogin =
            (req.url && (req.url.includes('next=') || req.url.includes('_rsc='))) ||
            req.headers['sec-fetch-dest'] === 'iframe' ||
            req.headers['rsc'] === '1';
          if (!isDosportsLogin) {
            return '/index.html';
          }
        },
      },
    },
  },
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        // Suppress "use client" directive warnings from framer-motion
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') {
          return;
        }
        warn(warning);
      },
    },
  },
  logLevel: 'warn', // Reduce verbose warnings
})
