import { icon, powers } from './icons'
import { sound } from './audio'
import { TAU } from './terrain'
const codes = ['KeyJ', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Space']
const { sin, cos, PI } = Math
const point = (r, a) => [250 + r * sin(a), 250 - r * cos(a)]
const wedge = (r1, r2, a, b) =>
  'M' +
  point(r1, a) +
  ' A' +
  [r1, r1, 0, 0, 1, ...point(r1, b)] +
  ' L' +
  point(r2, b) +
  ' A' +
  [r2, r2, 0, 0, 0, ...point(r2, a)] +
  ' Z'

export function powerWheel(el, state, battle, press) {
  const veil = document.createElement('div')
  veil.className = 'wheel'
  veil.setAttribute('aria-hidden', 'true')
  el.append(veil)
  veil.innerHTML = `<div class="dial">
  <svg viewBox="0 0 500 500" class="segments">
  <defs>
    <radialGradient id="smoke"><stop offset=".42" stop-color="#091111" stop-opacity=".97"/><stop offset="1" stop-color="#0d1516" stop-opacity=".73"/></radialGradient>
    <radialGradient id="power"><stop offset=".5" stop-color="#133128"/><stop offset="1" stop-color="#21674b"/></radialGradient>
  </defs>
  <circle cx="250" cy="250" r="112" fill="#090f10e6" stroke="#dcb67c" stroke-opacity=".75"/>
  <circle cx="250" cy="250" r="106" fill="none" stroke="#dcb67c" stroke-opacity=".23"/>
  <circle cx="250" cy="250" r="225" fill="none" stroke="#dbb278" stroke-opacity=".82"/>
  ${Array.from({ length: 120 }, (_, i) => {
    const a = (i * TAU) / 120,
      [x, y] = point(228, a),
      [u, v] = point(i % 10 ? 231 : 237, a)
    return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="#ecd19c" opacity="${i % 10 ? 0.62 : 1}"/>`
  }).join('')}
  ${powers
    .map((_, i) => {
      const a = (i * PI) / 3 - 0.509,
        b = (i * PI) / 3 + 0.509
      return `<g><path class="section" d="${wedge(220, 116, a, b)}"/><path class="trim" d="${wedge(220, 215, a, b)}"/></g>`
    })
    .join('')}
 </svg>
 ${powers
   .map(([symbol, key, title], i) => {
     const [x, y] = point(166, (i * PI) / 3)
     return `<button data-slot="${i}" aria-label="${title}" style="left:${x / 5}%;top:${y / 5}%">${icon(symbol)}<small>${key}</small></button>`
   })
   .join('')}
 <div class="wheelcenter"><i>Victor von Doom</i><strong></strong><span></span></div>
 </div>
 <div class="wheelguide"></div>`
  let selected = -1,
    ax = 0,
    ay = 0,
    mode = ''
  const dial = veil.querySelector('.dial'),
    guide = veil.querySelector('.wheelguide')
  const btns = [...veil.querySelectorAll('button')],
    slices = [...veil.querySelectorAll('g')]
  function text() {
    const title = veil.querySelector('strong'),
      description = veil.querySelector('.wheelcenter span')
    const item = powers[selected]
    title.textContent = item ? (selected === 5 && state.fly ? 'Land' : item[2]) : 'Powers'
    const left = battle.cd[selected] || 0
    description.textContent =
      left > 0
        ? 'Ready in ' + left.toFixed(1) + ' s'
        : item
          ? selected === 5 && state.fly
            ? 'Return to the ground.'
            : selected === 0
              ? 'Chain a bolt between enemies.'
              : item[3]
          : mode === 'touch'
            ? 'Tap a power'
            : 'Move the mouse or use the arrow keys'
    for (const [i, b] of btns.entries()) {
      b.classList.toggle('chosen', i === selected)
      slices[i].classList.toggle('chosen', i === selected)
      b.classList.toggle('spent', battle.cd[i] > 0.05)
      b.querySelector('small').textContent =
        battle.cd[i] > 0.05
          ? battle.cd[i].toFixed(1) + ' s'
          : mode === 'touch'
            ? powers[i][2]
            : powers[i][1]
    }
  }
  function select(i) {
    if (i === selected) return
    selected = i
    text()
    if (i >= 0) sound('move')
  }
  function choose(x, y, dead) {
    if (Math.hypot(x, y) < dead) select(-1)
    else select((Math.round(Math.atan2(x, -y) / (PI / 3)) + 6) % 6)
  }
  function open(kind) {
    if (state.wheel) return
    mode = kind
    selected = -1
    ax = ay = 0
    state.wheel = true
    veil.classList.add('visible')
    veil.setAttribute('aria-hidden', 'false')
    guide.innerHTML =
      kind === 'touch'
        ? 'Tap outside the wheel to cancel'
        : 'Release <kbd>Tab</kbd> to cast　 ·　 <kbd>Esc</kbd> Cancel'
    text()
  }
  function close(cast = false) {
    if (!state.wheel) return
    state.wheel = false
    veil.classList.remove('visible')
    veil.setAttribute('aria-hidden', 'true')
    if (cast && selected >= 0 && !(battle.cd[selected] > 0)) press(codes[selected])
  }
  function key(code) {
    const i = codes.indexOf(code)
    if (i >= 0) {
      select(i)
      return
    }
    if (/^Digit[1-6]$/.test(code)) {
      select(+code.at(-1) - 1)
      return
    }
    if (code === 'ArrowRight' || code === 'ArrowDown') select((selected + 1) % 6)
    if (code === 'ArrowLeft' || code === 'ArrowUp') select(selected < 0 ? 5 : (selected + 5) % 6)
    if (code === 'Enter') close(true)
  }
  function mouse(e) {
    if (!state.wheel || mode === 'touch') return
    if (document.pointerLockElement) {
      ax += e.movementX
      ay += e.movementY
      const k = Math.max(1, Math.hypot(ax, ay) / 92)
      ax /= k
      ay /= k
      choose(ax, ay, 14)
    } else {
      const rect = dial.getBoundingClientRect()
      choose(
        e.clientX - rect.left - rect.width / 2,
        e.clientY - rect.top - rect.height / 2,
        rect.width * 0.13,
      )
    }
  }
  veil.onpointerdown = (e) => {
    e.preventDefault()
    const button = e.target.closest('[data-slot]')
    if (button) {
      select(+button.dataset.slot)
      close(true)
      return
    }
    if (e.button === 2 || mode === 'touch') {
      close()
      return
    }
    mouse(e)
    close(true)
  }
  veil.oncontextmenu = (e) => e.preventDefault()
  return {
    open,
    close,
    key,
    mouse,
    tick() {
      if (state.wheel) text()
    },
  }
}
