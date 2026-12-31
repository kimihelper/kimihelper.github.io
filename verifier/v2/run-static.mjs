import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = path.resolve(import.meta.dirname, '../..')
const commands = []
function run(command, args) {
  try {
    execFileSync(command, args, { cwd: root, stdio: 'pipe', env: process.env })
    commands.push({ command: `${command} ${args.join(' ')}`, code: 0 })
  } catch (error) {
    commands.push({ command: `${command} ${args.join(' ')}`, code: error.status ?? 1, result: String(error) })
  }
}
run('npm', ['run', 'check'])
run('npm', ['run', 'build'])

const home = fs.readFileSync(path.join(root, 'src/pages/Home.tsx'), 'utf8')
const destinations = fs.readFileSync(path.join(root, 'contracts/destinations.ts'), 'utf8')
const staticHome = fs.readFileSync(path.join(root, 'static/app.js'), 'utf8')
const staticEntry = fs.readFileSync(path.join(root, 'static-preview.html'), 'utf8')
const staticComposition = fs.readFileSync(path.join(root, 'static/composition.js'), 'utf8')
const staticSw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8')
const output = path.join(root, 'dist')
let html = '', manifest = {}, sw = '', javascript = ''
if (fs.existsSync(path.join(output, 'index.html'))) {
  html = fs.readFileSync(path.join(output, 'index.html'), 'utf8')
  manifest = JSON.parse(fs.readFileSync(path.join(output, 'manifest.webmanifest'), 'utf8'))
  sw = fs.readFileSync(path.join(output, 'sw.js'), 'utf8')
  const assetDir = path.join(output, 'assets')
  const bundle = fs.readdirSync(assetDir).find((name) => /^index-.*\.js$/.test(name) && fs.statSync(path.join(assetDir, name)).size > 1_000_000)
  if (bundle) javascript = fs.readFileSync(path.join(assetDir, bundle), 'utf8')
}
const ids = ['paris', 'kyoto', 'santorini', 'swiss', 'rome', 'newyork']
const checks = [
  { name: 'TypeScript', pass: commands[0].code === 0 },
  { name: 'Static production build', pass: commands[1].code === 0 },
  { name: 'Six destinations', pass: ids.every((id) => destinations.includes(`id: '${id}'`)), value: ids.length },
  { name: 'Browser-side composition', pass: home.includes('composeTravelPhoto') && !home.includes("fetch('/api/compose'") },
  { name: 'Bundled image data', pass: javascript.includes('data:image/webp;base64') && javascript.includes('data:image/jpeg;base64') },
  { name: 'PWA manifest', pass: typeof manifest.name === 'string' && manifest.name.includes('旅刻') && Array.isArray(manifest.icons) && manifest.icons.length > 0 },
  { name: 'Service worker', pass: sw.includes('precacheAndRoute') },
  { name: 'Document entry', pass: html.includes('id="root"') && html.includes('viewport-fit=cover') },
  { name: 'Public no-build entry', pass: staticHome.includes('removeBackground') && !staticHome.includes('/api/compose') && !staticHome.includes('https://esm.sh') && !staticEntry.includes('text/babel') && staticEntry.includes('/static/app.js') },
  { name: 'Public image fallbacks', pass: staticComposition.includes('fetchRemoteImage') && staticComposition.includes('images.weserv.nl') },
  { name: 'Model cache preserved', pass: staticSw.includes("key.startsWith('roamo-static-')") },
  { name: 'Original-position anchor', pass: staticComposition.includes('bounds.centerX') && staticComposition.includes('bounds.centerY') && staticComposition.includes('trimmed.bounds.centerX * WIDTH') && !staticComposition.includes('HEIGHT * 0.95 - subject.height') },
]
const pass = checks.every((check) => check.pass)
const report = { timestamp: new Date().toISOString(), version: 'v2', pass, checks, commands }
fs.appendFileSync(path.join(root, 'verifier/runs/v2.jsonl'), JSON.stringify(report) + '\n')
console.log(JSON.stringify(report, null, 2))
if (!pass) process.exit(1)
