import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync(f, 'utf8')
const { name, version, description } = JSON.parse(read('package.json'))
writeFileSync(
  'desktop/runtime/package.json',
  JSON.stringify(
    {
      name,
      version,
      description,
      author: 'Sahilpreetsinghvirdi',
      productName: 'Doctor Doom - Reign of Ash',
      main: 'main.cjs',
      private: true,
    },
    null,
    2,
  ),
)
const notices = [
  'three',
  '@fontsource/cinzel',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  'electron',
].map((n) => n + '\n' + read('node_modules/' + n + '/LICENSE'))
notices.push(
  '@dimforge/rapier3d-compat · Dimforge\n' + read('desktop/Apache-2.0.txt'),
  read('ASSETS.md'),
)
writeFileSync('dist/Third-Party-Notices.txt', notices.join('\n\n'))
