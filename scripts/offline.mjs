import { build } from 'vite'
import { copyFileSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname } from 'node:path'
const types = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
}
function data(file) {
  return 'data:' + types[extname(file)] + ';base64,' + readFileSync(file).toString('base64')
}
const bundle = await build({
  mode: 'offline',
  build: {
    write: false,
    assetsInlineLimit: 1e7,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const get = (f) => bundle.output.find((x) => x.fileName.endsWith(f))
const art = Object.fromEntries(
  readdirSync('public/art').map((name) => [name, data('public/art/' + name)]),
)
let js = get('.js').code.replaceAll('</script', '<\\/script')
let css = get('.css').source.replace(/url\(\.\.\/art\/([^)]*)\)/g, (_, key) => 'url(' + art[key] + ')')
let html = get('index.html')
  .source.replace(/<script[^>]*src=.*?<\/script>/g, '')
  .replace(/<link rel="(stylesheet|preload)"[^>]*>/g, '')
  .replaceAll('./sigil.svg', data('public/sigil.svg'))
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script>window.localArt=' +
      JSON.stringify(art) +
      '</script>\n<script type="module">' +
      js +
      '</script></body>',
  )
mkdirSync('dist', { recursive: true })
// The standalone page carries its own license notices for offline distribution.
const notices = [
  'three',
  '@fontsource/cinzel',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
].map((dep) => dep + '\n' + readFileSync('node_modules/' + dep + '/LICENSE', 'utf8'))
notices.push(readFileSync('ASSETS.md', 'utf8'))
const licenses = notices.join('\n\n').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
html = html.replace(
  '</head>',
  () => '<script id="licenses" type="text/plain">' + licenses + '</script></head>',
)
writeFileSync('dist/Doctor-Doom.html', html)
copyFileSync('downloads/Doctor-Doom.glb', 'dist/Doctor-Doom.glb')
