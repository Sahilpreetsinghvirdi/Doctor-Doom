import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { extname } from 'node:path'
import { zipSync, strToU8 } from 'fflate'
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
writeFileSync('dist/Doctor-Doom.html', html)
const files = {
  'Doctor-Doom.html': strToU8(html),
  'How to play.txt': strToU8(
    'Extract the game, then open Doctor-Doom.html in a current browser with WebGL 2 enabled. Select Enter World and press W to move. Click the world to aim. Press Esc or P to pause. The Controls and Abilities menus have the full move list. Keep this file in the same location to retain browser saves.\n',
  ),
}
for (const dep of ['three', '@fontsource/cinzel', '@fontsource/barlow', '@fontsource/barlow-condensed'])
  files['Licenses/' + dep.split('/').at(-1) + '.txt'] = readFileSync('node_modules/' + dep + '/LICENSE')
writeFileSync('dist/Doctor-Doom.zip', zipSync(files, { level: 5 }))
