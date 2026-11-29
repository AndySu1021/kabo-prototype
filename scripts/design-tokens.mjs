import { readFile, writeFile } from 'node:fs/promises'

const json = new URL('../../kabo-design-system-v1/design-tokens.json', import.meta.url)
const output = new URL('design-tokens.css', json)
const tokens = JSON.parse(await readFile(json, 'utf8'))

function declarations(group, path = ['kabo']) {
  return Object.entries(group).flatMap(([key, value]) => {
    const name = [...path, key]
    return typeof value === 'object' ? declarations(value, name) : `  --${name.join('-')}: ${value};`
  })
}

const header = '/* KABO v1.0 — generated from design-tokens.json. Breakpoint variables are reference values, not usable in native media queries. */'
const css = `${header}\n:root {\n${declarations(tokens).join('\n')}\n}\n`

if (process.argv.includes('--check')) {
  if (css !== await readFile(output, 'utf8')) {
    process.exitCode = 1
    console.error('Design tokens have changed. Run npm run tokens:sync.')
  }
} else {
  await writeFile(output, css)
}
