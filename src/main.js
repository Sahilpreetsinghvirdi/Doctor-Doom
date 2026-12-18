import './style.css'
import { chronicle, conclusion } from './chronicle'
import { icon, powers } from './icons'
import { volume, sound } from './audio'
const $ = (s) => document.querySelector(s),
  menu = $('#menu'),
  panel = $('#panel'),
  utility = $('#utility'),
  nav = $('nav'),
  loading = $('#loading')
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
const prefs = {
  touch: false,
  sound: 0.5,
  sensitivity: 1,
  quality: 'High',
  shake: true,
  ...read('ash-options', {}),
}
let avatar = null,
  importing = false
let game,
  selected = 0,
  current = '',
  paused = false,
  muted = prefs.sound === 0
const saved = () => read('cinderfall', null)
const opts = () => {
  try {
    localStorage.setItem('ash-options', JSON.stringify(prefs))
  } catch {}
}
const action = (id, i, label) => `<button class="action" data-go="${id}">${icon(i)}${label}</button>`
function buttons() {
  const items = [
    ['story', 'book', 'Story Mode'],
    ['play', 'enter', saved() ? 'Continue World' : 'Open World'],
    ['powers', 'powers', 'Abilities'],
    ['controls', 'controls', 'Controls'],
    ['settings', 'settings', 'Settings'],
  ]
  nav.innerHTML = items
    .map(
      ([id, i, t], n) =>
        `<button data-go="${id}" class="${n === selected ? 'active' : ''}">${icon(i)}${t}</button>`,
    )
    .join('')
  Array.from(nav.children).forEach((b, n) => {
    b.onpointerenter = b.onfocus = () => select(n)
  })
}
function tools() {
  utility.innerHTML = `<button aria-label="${muted ? 'Enable sound' : 'Mute sound'}" title="${muted ? 'Enable sound' : 'Mute sound'}" data-go="audio">${icon(muted ? 'muted' : 'sound')}</button><button aria-label="Toggle fullscreen" title="Toggle fullscreen" data-go="fullscreen">${icon('full')}</button>`
  if (window.doomPC)
    utility.innerHTML +=
      '<button data-go="quit" title="Quit game" aria-label="Quit game">' + icon('power') + '</button>'
}
function select(n) {
  if (selected !== n) sound('move')
  selected = n
  Array.from(nav.children).forEach((el, i) => el.classList.toggle('active', i === n))
}
function dialog(title, html, close = true) {
  panel.className = ''
  panel.onkeydown = panel.oninput = null
  panel.innerHTML =
    '<h2>' +
    title +
    '</h2>' +
    html +
    (close ? '<button class="x" aria-label="Back" data-go="back">' + icon('close') + '</button>' : '')
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
}
function settings() {
  dialog(
    'Settings',
    `<div class="row"><label for="sound">Sound volume</label><input id="sound" type="range" min="0" max="1" step=".05" value="${prefs.sound}"></div>
  <div class="row"><label for="sensitivity">Look sensitivity</label><input id="sensitivity" type="range" min=".25" max="2" step=".05" value="${prefs.sensitivity}"></div>
  <div class="row"><label for="quality">Graphics</label><select id="quality">${['Low', 'Medium', 'High'].map((q) => '<option ' + (prefs.quality === q ? 'selected' : '') + '>' + q + '</option>').join('')}</select></div>
  <div class="row"><label for="touch">On-screen touch controls</label><input type="checkbox" id="touch" ${prefs.touch ? 'checked' : ''}></div>
  <div class="row"><label for="shake">Camera shake</label><input type="checkbox" id="shake" ${prefs.shake ? 'checked' : ''}></div>
  <div class="row import">
    <p><strong>Character model</strong><output id="modelStatus" aria-live="polite"></output></p>
    <input type="file" id="glb" accept=".glb" hidden>
    <button id="importModel">Import GLB</button><button id="restoreModel">Restore</button>
  </div>
  ${!menu.hidden && saved() ? action('reset', 'restart', 'Start new journey') : ''}`,
  )
  modelLabel()
  const input = $('#glb')
  $('#importModel').onclick = () => input.click()
  $('#restoreModel').onclick = () => equip(null)
  input.onchange = async () => {
    const file = input.files[0]
    if (!file || importing) return
    input.value = ''
    importing = true
    modelLabel()
    let message = ''
    try {
      const { readCharacter } = await import('./avatar')
      equip(await readCharacter(file))
    } catch (e) {
      message = /^(Choose |Embed |The model )/.test(e.message)
        ? e.message
        : 'Unable to load this GLB. Use an uncompressed model with embedded textures.'
    } finally {
      importing = false
      modelLabel(message)
    }
  }
  panel.oninput = ({ target: t }) => {
    if (t.type === 'file') return
    prefs[t.id] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? Number(t.value) : t.value
    opts()
    muted = prefs.sound === 0
    tools()
    volume(prefs.sound)
    if (t.id === 'quality') game?.resize()
  }
}
function equip(next) {
  game?.equip(next)
  avatar?.dispose()
  avatar = next
  modelLabel()
}
function modelLabel(error) {
  if (!$('#modelStatus')) return
  $('#restoreModel').hidden = !avatar
  $('#restoreModel').disabled = $('#importModel').disabled = importing
  const label = avatar
    ? avatar.name +
      ' · ' +
      (avatar.clips.length ? avatar.clips.length + ' animation clips' : 'Static pose') +
      ' · This session only'
    : 'Doctor Doom · Built in. Local imports last for this session.'
  $('#modelStatus').textContent = error || (importing ? 'Opening model…' : label)
}
const keyList = [
  ...(window.doomPC ? [['Window / fullscreen', 'Alt + Enter · F11']] : []),
  ['Move', 'W A S D'],
  ['Story · interact / time a lock', 'Hold G / tap G'],
  ['Look around', 'Mouse · drag · ← ↑ ↓ →'],
  ['Focus aim / zoom', 'Hold right click or C · wheel'],
  ['Gauntlet Arc', 'Left click · J'],
  ['Sprint / fast flight', 'Shift'],
  ['Toggle flight', 'Space'],
  ['Rise / descend in flight', 'Z / X'],
  ['Power wheel', 'Hold Tab · point · release'],
  ['Quick cast', 'Q E R F'],
  ['Reverse view / hide HUD', 'V / H'],
  ['Show objective / world map', 'Hold T · M'],
  ['Pause / resume', 'Esc · P'],
]
function show(type) {
  current = type
  if (type === 'story') chronicle(panel, dialog, (chapter) => play(false, chapter))
  if (type === 'chapter') {
    dialog(game.story.book.title, conclusion(game.story, action), false)
    panel.classList.add('ending')
    panel.querySelector('button').focus()
  }
  if (type === 'pause')
    dialog(
      'Paused',
      action('resume', 'enter', 'Resume') +
        action('map', 'map', 'World map') +
        (game.story
          ? action('retry', 'restart', 'Retry checkpoint') + action('story', 'book', 'Chapters')
          : action('ridge', 'restart', 'Return to the ridge')) +
        action('powers', 'powers', 'Abilities') +
        action('controls', 'controls', 'Controls') +
        action('settings', 'settings', 'Settings') +
        action('home', 'home', 'Save & exit'),
      false,
    )
  if (type === 'map') dialog(game.story?.book.title ?? 'The Ashlands', game.map())
  if (type === 'settings') settings()
  if (type === 'powers')
    dialog(
      'Abilities',
      powers
        .map(
          ([i, k, t, p]) =>
            `<div class="row">${icon(i)}<p><strong>${t}</strong>${p}</p><kbd>${k}</kbd></div>`,
        )
        .join(''),
    )
  if (type === 'controls')
    dialog(
      'Controls',
      keyList.map(([n, k]) => `<div class="row"><span>${n}</span><kbd>${k}</kbd></div>`).join(''),
    )
  if (type === 'reset')
    dialog(
      'New journey',
      '<p>Replace your current save and restore all three seals?</p>' +
        action('new', 'restart', 'Start over') +
        action('back', 'close', 'Cancel'),
      false,
    )
  if (type === 'dead')
    dialog(
      'Fallen in battle',
      (game.story
        ? '<p>Resume from the current story objective.</p>'
        : '<p>Your broken seals and collected relics are safe.</p>') +
        action('retry', 'restart', 'Rise again') +
        action('home', 'home', 'Main menu'),
      false,
    )
  if (type === 'win')
    dialog(
      'The sky is yours',
      '<p>The Tempest Regent has fallen. The storm has lost its master. Explore the Ashlands for any relics you missed, or begin again.</p>' +
        action('resume', 'fly', 'Free roam') +
        action('home', 'home', 'Save & exit'),
      false,
    )
}
function pause(type = 'pause') {
  if (!game || paused || !menu.hidden) return
  paused = true
  game.pause()
  document.exitPointerLock?.()
  show(type)
}
function resume() {
  panel.close()
  paused = false
  game.resume()
}
function back() {
  if (current === 'chapter') return go('home')
  if (current === 'story' && paused && game.story?.complete) return show('chapter')
  if (['win', 'dead', 'reset'].includes(current)) {
    if (current === 'reset') show('settings')
    return
  }
  if (!paused) panel.close()
  else if (['map', 'pause'].includes(current)) resume()
  else show('pause')
}
async function play(reset, chapter) {
  panel.close()
  $('progress').value = 0
  loading.hidden = false
  menu.hidden = utility.hidden = true
  try {
    if (!game) {
      const { createGame } = await import('./game')
      game = await createGame($('#game'), prefs, pause, (v) => {
        $('progress').value = v
      })
    }
    if (reset)
      try {
        localStorage.removeItem('cinderfall')
      } catch {}
    game.equip(avatar)
    game.start(chapter ? null : saved(), chapter)
    loading.hidden = true
    resume()
  } catch (e) {
    console.error(e)
    loading.hidden = true
    menu.hidden = utility.hidden = false
    current = 'error'
    dialog(
      'Could not enter',
      '<p>Use a WebGL 2 capable browser with hardware acceleration. Check your connection and try again.</p>',
    )
  }
}
function go(id) {
  if (id === 'audio') {
    muted = !muted
    prefs.sound = muted ? 0 : 0.5
    opts()
    tools()
  }
  volume(prefs.sound)
  if (id !== 'audio') sound('select')
  switch (id) {
    case 'quit':
      window.doomPC?.quit()
      break
    case 'fullscreen':
      if (window.doomPC) {
        window.doomPC.toggleScreen()
        break
      }
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen?.()
      )?.catch(() => {})
      break
    case 'audio':
      break
    case 'play':
    case 'new':
      play(id === 'new')
      break
    case 'back':
      back()
      break
    case 'resume':
      resume()
      break
    case 'ridge':
      game.ridge()
      resume()
      break
    case 'retry':
      game.respawn()
      resume()
      break
    case 'home':
      game.save()
      panel.close()
      paused = false
      menu.hidden = utility.hidden = false
      selected = 0
      buttons()
      break
    default:
      show(id)
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]')
  if (b) go(b.dataset.go)
})
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  back()
})
document.addEventListener('keydown', (e) => {
  if (e.repeat || !loading.hidden) return
  if (panel.open) {
    if ((e.code === 'KeyM' && current === 'map') || (e.code === 'KeyP' && current === 'pause')) back()
    return
  }
  if (!menu.hidden) {
    if (['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault()
      const count = nav.children.length
      select((selected + (['ArrowUp', 'KeyW'].includes(e.code) ? count - 1 : 1)) % count)
      if (nav.contains(document.activeElement)) nav.children[selected].focus()
    }
    if (e.key === 'Enter' && document.activeElement.tagName !== 'BUTTON') {
      e.preventDefault()
      go(nav.children[selected].dataset.go)
    }
  } else if (e.code === 'KeyM') pause('map')
  else if (['Escape', 'KeyP'].includes(e.code)) {
    e.preventDefault()
    pause()
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause()
    volume(0)
  } else volume(prefs.sound)
})
buttons()
tools()
const canvas = $('#sparks'),
  ctx = canvas.getContext('2d')
const embers = Array.from({ length: 84 }, () => [
  Math.random(),
  Math.random(),
  Math.random(),
  Math.random() * 25,
])
function drift(t) {
  requestAnimationFrame(drift)
  if (menu.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
    canvas.width = innerWidth
    canvas.height = innerHeight
  }
  ctx.clearRect(0, 0, innerWidth, innerHeight)
  ctx.shadowColor = '#ff3600'
  ctx.shadowBlur = 6
  for (const [a, b, s, f] of embers) {
    const k = t * 0.0001 * (0.25 + s),
      x = ((a + k * 0.16 + Math.sin(f + k * 5) * 0.03) % 1) * innerWidth,
      y = (1 - ((b + k * 0.46) % 1)) * innerHeight
    ctx.globalAlpha = (0.42 + 0.38 * Math.sin(f + k * 13)) * s
    ctx.fillStyle = '#ff913c'
    ctx.beginPath()
    ctx.ellipse(x, y, 0.65 + s * 0.58, 1 + s * 2, 0.5 + Math.sin(f + k * 10), 0, 2 * Math.PI)
    ctx.fill()
  }
}
drift(0)
