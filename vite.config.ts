import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        proxy: {
            // Use IPv4 explicitly to avoid ::1 (IPv6) ECONNREFUSED on some Windows setups
            '/api': 'http://127.0.0.1:8787',
        },
    },
})
