import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dir = fileURLToPath(new URL('../скетчи/', import.meta.url))
const manifestPath = fileURLToPath(new URL('../src/sketches-order.json', import.meta.url))
const imagePattern = /\.(jpe?g|png|webp|avif|gif|svg)$/i

const files = readdirSync(dir).filter((name) => imagePattern.test(name))

const known = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, 'utf8'))
  : []

const knownSet = new Set(known)

const added = files
  .filter((name) => !knownSet.has(name))
  .sort((a, b) => statSync(`${dir}${a}`).mtimeMs - statSync(`${dir}${b}`).mtimeMs)
  .reverse()

const order = [...added, ...known.filter((name) => files.includes(name))]

writeFileSync(manifestPath, `${JSON.stringify(order, null, 2)}\n`)

console.log(`sketches: ${order.length} in order, ${added.length} new`)
