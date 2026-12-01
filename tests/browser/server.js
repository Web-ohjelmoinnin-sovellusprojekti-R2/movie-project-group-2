import { createServer } from 'vite'
import { startTestApi } from '../helpers/testApi.js'

const origin = new URL(process.env.BROWSER_TEST_ORIGIN)
const api = await startTestApi({ origin: origin.origin })
const vite = await createServer({
  envFile: false,
  cacheDir: 'node_modules/.vite-browser-tests',
  define: { 'import.meta.env.VITE_API_URL': JSON.stringify(origin.origin) },
  server: {
    host: origin.hostname,
    port: Number(origin.port),
    strictPort: true,
    hmr: false,
    proxy: { '/api': api.baseUrl },
  },
})

await vite.listen()

async function close() {
  await vite.close()
  await api.close()
}
process.once('SIGTERM', close)
process.once('SIGINT', close)
