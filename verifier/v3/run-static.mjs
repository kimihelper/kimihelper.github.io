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
const staticDestinations = fs.readFileSync(path.join(root, 'static/destinations.js'), 'utf8')
const staticHome = fs.readFileSync(path.join(root, 'static/app.js'), 'utf8')
const staticEntry = fs.readFileSync(path.join(root, 'static-preview.html'), 'utf8')
const staticComposition = fs.readFileSync(path.join(root, 'static/composition.js'), 'utf8')
const staticImage = fs.readFileSync(path.join(root, 'static/image.js'), 'utf8')
const reactImage = fs.readFileSync(path.join(root, 'src/lib/image.ts'), 'utf8')
const staticSw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8')
const output = path.join(root, 'dist')
let html = '', manifest = {}, sw = ''
if (fs.existsSync(path.join(output, 'index.html'))) {
  html = fs.readFileSync(path.join(output, 'index.html'), 'utf8')
  manifest = JSON.parse(fs.readFileSync(path.join(output, 'manifest.webmanifest'), 'utf8'))
  sw = fs.readFileSync(path.join(output, 'sw.js'), 'utf8')
}
const ids = ['paris', 'kyoto', 'santorini', 'swiss', 'rome', 'newyork', 'iceland', 'venice', 'london', 'prague', 'bali', 'tokyo']
const slots = ['day', 'sunset', 'night']
const variantCount = (source) => (source.match(/variant\(/g) || []).length
const checks = [
  { name: 'TypeScript', pass: commands[0].code === 0 },
  { name: 'Static production build', pass: commands[1].code === 0 },
  { name: 'Twelve destinations', pass: ids.every((id) => destinations.includes(`destination('${id}'`) && staticDestinations.includes(`destination('${id}'`)), value: ids.length },
  { name: 'Three time-slot variants', pass: variantCount(destinations) === 36 && variantCount(staticDestinations) === 36 && slots.every((slot) => destinations.includes(`${slot}:`) && staticDestinations.includes(`${slot}:`)), value: variantCount(staticDestinations) },
  { name: 'Time slots contract', pass: destinations.includes("id: 'day'") && destinations.includes("id: 'sunset'") && destinations.includes("id: 'night'") && staticDestinations.includes("{ id: 'day', label: '日間' }") },
  { name: 'Daytime analysis', pass: staticImage.includes('analyzeDaytime') && reactImage.includes('analyzeDaytime') && staticImage.includes('luminance < 0.3') && staticImage.includes('warmth > 0.1') },
  { name: 'Auto time matching UI', pass: staticHome.includes('data-time="auto"') && staticHome.includes('chooseTime') && staticHome.includes('已自動匹配景點照') && home.includes('chooseTime') && home.includes('analyzeDaytime') },
  { name: 'Browser-side composition', pass: home.includes('composeTravelPhoto') && !home.includes("fetch('/api/compose'") },
  { name: 'PWA manifest', pass: typeof manifest.name === 'string' && manifest.name.includes('旅刻') && Array.isArray(manifest.icons) && manifest.icons.length > 0 },
  { name: 'Service worker', pass: sw.includes('precacheAndRoute') },
  { name: 'Document entry', pass: html.includes('id="root"') && html.includes('viewport-fit=cover') },
  { name: 'Public no-build entry', pass: staticHome.includes('removeBackground') && !staticHome.includes('/api/compose') && !staticHome.includes('https://esm.sh') && !staticEntry.includes('text/babel') && staticEntry.includes('/static/app.js') },
  { name: 'Public image fallbacks', pass: staticComposition.includes('fetchRemoteImage') && staticComposition.includes('images.weserv.nl') },
  { name: 'Commons image hosts', pass: staticSw.includes('commons.wikimedia.org') && staticSw.includes('upload.wikimedia.org') && staticDestinations.includes('Special:FilePath') },
  { name: 'Model cache preserved', pass: staticSw.includes("key.startsWith('roamo-static-')") && staticSw.includes('roamo-static-v10') },
  { name: 'Original-position anchor', pass: staticComposition.includes('bounds.centerX') && staticComposition.includes('bounds.centerY') && staticComposition.includes('trimmed.bounds.centerX * WIDTH') && !staticComposition.includes('HEIGHT * 0.95 - subject.height') },
]
const pass = checks.every((check) => check.pass)
const report = { timestamp: new Date().toISOString(), version: 'v3', pass, checks, commands }
fs.appendFileSync(path.join(root, 'verifier/runs/v3.jsonl'), JSON.stringify(report) + '\n')
console.log(JSON.stringify(report, null, 2))
if (!pass) process.exit(1)
