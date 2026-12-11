import { defineConfig } from 'vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const packageOutput = path.resolve(root, 'dist/npm-package')

export default defineConfig({
  publicDir: false,
  resolve: {
    alias: {
      '@tomsoftware/logger': path.resolve(root, 'packages/logger/index.ts'),
      '@tomsoftware/virtual-fs': path.resolve(root, 'packages/virtual-fs/index.ts')
    }
  },
  build: {
    outDir: packageOutput,
    emptyOutDir: true,
    sourcemap: false,
    lib: {
      entry: {
        index: path.resolve(root, 'packages/vi-lib/index.ts'),
        'logger/index': path.resolve(root, 'packages/logger/index.ts'),
        'virtual-fs/index': path.resolve(root, 'packages/virtual-fs/index.ts')
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`
    },
    rollupOptions: {
      external: []
    }
  }
})
