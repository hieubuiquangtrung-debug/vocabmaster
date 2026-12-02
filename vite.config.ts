import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// Optional local testing against the teacher's already deployed account API.
// No local authentication bypass. Never forward credentials to an untrusted host.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VM_')
  const raw = env.VM_ACCOUNT_API_ORIGIN?.trim()
  let origin: string | undefined
  if (raw) {
    const url = new URL(raw)
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('VM_ACCOUNT_API_ORIGIN must be a trusted HTTPS origin only')
    origin = url.origin
  }
  return {
    plugins: [react(), tailwindcss()],
    server: origin ? {proxy: {'^/api/student-account$': {target: origin, changeOrigin: true, secure: true}}} : undefined,
  }
})
