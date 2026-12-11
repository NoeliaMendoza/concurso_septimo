import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { adsTxt } from './src/features/ads/adsense-config'

function adsTxtFile(): Plugin {
  let content: string | undefined
  return {
    name: 'radar-ads-txt',
    apply: 'build',
    configResolved(config) { content = adsTxt(config.env.VITE_ADSENSE_CLIENT) },
    generateBundle() {
      if (content) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: content })
    },
  }
}

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.endsWith('/src/features/radar/data/worldpop.json')) return 'poblacion-santo-domingo'
          if (id.includes('/src/features/radar/data/')) return 'catalogo-santo-domingo'
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    adsTxtFile(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        id: '/',
        name: 'Radar SD | Oportunidades comerciales',
        short_name: 'Radar SD',
        description: 'Explora oportunidades comerciales por zona en Santo Domingo.',
        lang: 'es-EC',
        theme_color: '#f2f4f5',
        background_color: '#f2f4f5',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/radar-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/radar-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/radar-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,ico,jpg}'],
      },
    }),
  ],
})
