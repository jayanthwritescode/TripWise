import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

// Hash actual bytes so an illustration-only change also installs the new shell.
const dir = process.argv[2] || 'dist'
const notices = [
  '@fontsource-variable/plus-jakarta-sans',
  '@fontsource-variable/playfair-display',
  'leaflet',
  'react',
  'react-dom',
  'lucide-react',
  'zod',
]
writeFileSync(
  dir + '/licenses.txt',
  notices.map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')).join('\n\n'),
)
const names = readdirSync(dir, { recursive: true })
  .filter((f) => /\.(js|css|woff2|png|html|svg)$/.test(f) && f !== 'sw.js')
  .sort()
const digest = createHash('sha256')
for (const name of names) digest.update(name).update(readFileSync(dir + '/' + name))
writeFileSync(
  dir + '/sw.js',
  'const VERSION="tripwise-' +
    digest.digest('hex').slice(0, 16) +
    '", FILES=' +
    JSON.stringify(names.map((f) => '/' + f)) +
    ';\n' +
    readFileSync('scripts/offline.js', 'utf8'),
)
