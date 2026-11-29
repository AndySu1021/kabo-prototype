import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const { breakpoint } = JSON.parse(readFileSync(
  new URL('../kabo-design-system-v1/design-tokens.json', import.meta.url), 'utf8',
)) as { breakpoint: Record<string, string> }

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [{
        postcssPlugin: 'kabo-breakpoints',
        AtRule: {
          media(rule) {
            rule.params = rule.params.replace(/\bkabo-(tablet|desktop)\b/g, (_, name: string) => breakpoint[name])
          },
        },
      }],
    },
  },
  base: '/kabo-prototype/',
})
