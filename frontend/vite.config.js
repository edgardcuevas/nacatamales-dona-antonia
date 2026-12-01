import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { siteUrlPlugin } from './vite.siteUrlPlugin.js'
import { seoRoutesPlugin } from './vite.seoRoutes.js'

// https://vite.dev/config/
// VITE_SITE_URL sale de .env.production o del entorno del despliegue.
// REQUIRE_SITE_URL no lleva prefijo VITE_ a proposito: es una bandera del
// comando de build, no un dato que deba acabar en el bundle.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  // El mismo proxy para dev y para preview. `preview` sirve el build real
  // y NO monta HMR: es la forma de enseñar el panel por un túnel sin que
  // la página se recargue sola cada vez que el WebSocket de Vite se cae
  // al cambiar de aplicación en el teléfono.
  const proxy = {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true,
    },
  }

  return {
    plugins: [
      react(),
      siteUrlPlugin(env.VITE_SITE_URL, { requireSiteUrl: process.env.REQUIRE_SITE_URL === '1' }),
      // Un index.html por ruta publica con su titulo, descripcion y canonical.
      seoRoutesPlugin(env.VITE_SITE_URL),
    ],
    server: { proxy },
    preview: { proxy },
  }
})
