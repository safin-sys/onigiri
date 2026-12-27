import { defineConfig } from 'wxt';

export default defineConfig({
  outDir: '.output',
  outDirTemplate: '{{browser}}-mv{{manifestVersion}}{{modeSuffix}}',
  manifestVersion: 3,
  vite: () => ({
    optimizeDeps: {
      exclude: ['lindera-wasm-web-ipadic'],
    },
  }),
  manifest: ({ browser }) => ({
    name: 'Onigiri',
    description: 'Onigiri browser extension',
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'onigiri@example.com',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {}),
  }),
});
