import './hud.css'
import * as T from 'three'
import { dist, sites, relics, height, fault, clamp } from './terrain'
import { icon, powers } from './icons'
const label = ['I', 'II', 'III', 'IV']
export function makeHud(target, state, battle, onPause) {
  const el = document.createElement('div')
  el.id = 'hud'
  target.append(el)
  const $ = (q) => el.querySelector(q)
  el.innerHTML = `
 <div class="vignette"></div><div class="pain"></div>
 <div class="quest"><b></b><span></span></div>
 <div id="boss" hidden>Tempest Regent<div><i></i></div></div>
 <div class="reticle">✧</div>
 <div class="way"><i></i><b></b></div>
 <div class="bars"></div>
 <div class="hudtools"><button id="worldmap" title="World map">${icon('map')}<kbd>M</kbd></button><button id="pause" title="Pause">${icon('pause')} <kbd>Esc</kbd></button></div>
 <div class="status"><div class="avatar"></div><div class="stats"><b>Doctor Doom</b><div class="life"><i></i></div><span></span></div></div>
 <div class="powers">${powers.map(([i, k, title], n) => `<button data-power="${n}" aria-label="${title}" title="${title} · ${k}">${icon(i)}<span></span><kbd>${k}</kbd></button>`).join('')}</div>
 <div class="toast"></div>
 <div class="look"></div><div class="pad"><i></i></div>
 <div id="flight"><button data-hold="KeyZ">↑</button><button data-hold="KeyX">↓</button></div>
 <button data-hold="ShiftLeft" id="boost">Boost</button>
 <div class="hint">RMB focus &nbsp; · &nbsp; Wheel zoom &nbsp; · &nbsp; H hide HUD</div>`
  const bars = Array.from({ length: 25 }, () => {
    const bar = document.createElement('div')
    bar.innerHTML = '<i></i>'
    $('.bars').append(bar)
    return bar
  })
  const slot = Array.from(el.querySelectorAll('[data-power]'))
  const stick = { x: 0, y: 0 }
  let expiry = 0,
    hidden = false,
    dragging = null
  function bind(press, look) {
    $('#worldmap').onclick = () => onPause('map')
    $('#pause').onclick = () => onPause()
    for (const [i, b] of slot.entries()) {
      b.onpointerdown = (e) => {
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        if (i === 0) state.keys.add('KeyJ')
        press(['KeyJ', 'KeyQ', 'KeyE', 'KeyR', 'KeyF', 'Space'][i])
      }
      b.onlostpointercapture = () => {
        if (!i) state.keys.delete('KeyJ')
      }
    }
    el.querySelectorAll('[data-hold]').forEach((b) => {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId)
        state.keys.add(b.dataset.hold)
      }
      b.onlostpointercapture = () => state.keys.delete(b.dataset.hold)
    })
    const pad = $('.pad')
    function drive(e) {
      const box = pad.getBoundingClientRect()
      stick.x = clamp(((e.clientX - box.left) / box.width) * 3 - 1.5, -1, 1)
      stick.y = clamp(1.5 - ((e.clientY - box.top) / box.height) * 3, -1, 1)
      pad.firstChild.style.transform = 'translate(' + stick.x * 76 + '%,' + -stick.y * 76 + '%)'
    }
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId)
      drive(e)
      press('move')
    }
    pad.onpointermove = (e) => {
      if (pad.hasPointerCapture(e.pointerId)) drive(e)
    }
    pad.onlostpointercapture = clear
    const view = $('.look')
    view.onpointerdown = (e) => {
      view.setPointerCapture(e.pointerId)
      dragging = e
    }
    view.onpointermove = (e) => {
      if (dragging) {
        look((e.clientX - dragging.clientX) * 2, (e.clientY - dragging.clientY) * 2)
        dragging = e
      }
    }
    view.onlostpointercapture = () => (dragging = null)
  }
  function clear() {
    stick.x = stick.y = 0
    $('.pad i').style.transform = ''
    dragging = null
  }
  function message(s, ttl = 2) {
    $('.toast').textContent = s
    expiry = state.time + ttl
  }
  function reset() {
    hidden = false
    clear()
  }
  function draw(spin) {
    const { p, camera, time } = state
    el.classList.toggle('clean', hidden)
    el.classList.toggle('focus', !!state.aim || state.keys.has('KeyC'))
    el.classList.toggle('intro', spin > 0.08)
    if (hidden) return
    const { broken, found } = battle.data(),
      obj = battle.objective(),
      boss = battle.enemies.find((e) => e.boss && e.hp > 0)
    $('.toast').hidden = time > expiry
    $('.quest b').textContent = state.won
      ? 'The realm is yours'
      : broken.length < 3
        ? 'Break the seals  ·  ' + broken.length + ' / 3'
        : 'Defeat the Tempest Regent'
    const d = obj ? dist(obj, p) : 0,
      index = sites.indexOf(obj)
    const guards = battle.enemies.filter((e) => e.site === index && e.hp > 0).length
    $('.quest span').textContent = obj
      ? obj.name +
        '   ·   ' +
        (d < 35 && index < 3
          ? guards
            ? guards + ' sentinels left'
            : 'Approach the seal'
          : Math.round(d) + ' m')
      : 'Free roam'
    $('.way').hidden = !obj || d < 13
    if (obj) {
      const screen = new T.Vector3(obj.x, height(obj.x, obj.z) + 30, obj.z).project(camera)
      const a = Math.atan2(obj.x - p.x, p.z - obj.z) - state.yaw
      const x = screen.z > 1 ? (Math.sin(a) > 0 ? 94 : 6) : clamp((1 + screen.x) * 50, 6, 94)
      $('.way').style.left = x + '%'
      $('.way').style.top =
        (screen.z > 1 ? 45 : clamp((1 - screen.y) * 50, 19, x > 33 && x < 54 ? 35 : 68)) + '%'
      $('.way b').textContent = label[index] + ' · ' + Math.round(d) + ' m'
    }
    $('.life i').style.width = state.hp + '%'
    $('.stats span').textContent = Math.round(state.hp) + ' HP    ·    ' + found.length + ' / 7 relics'
    $('.pain').style.opacity = state.hit
    $('#flight').hidden = !state.fly
    $('.hint').hidden = time > 12
    slot.forEach((b, i) => {
      const left = battle.cd[i] || 0
      b.classList.toggle('pressed', i === state.used && time - state.usedAt < 0.18)
      b.style.setProperty('--charge', 100 - (100 * left) / (battle.cooldowns[i] || 1) + '%')
      b.classList.toggle('cooling', left > 0 && i !== 0)
      b.classList.toggle('on', (i === 5 && state.fly) || (i === 2 && battle.ward > 0))
      b.querySelector('span').textContent = i !== 0 && left ? Math.ceil(left) : ''
    })
    $('#boss').hidden = !boss || dist(boss.pos, p) > 62
    if (boss) $('#boss i').style.width = (100 * boss.hp) / boss.max + '%'
    bars.forEach((b, i) => {
      const e = battle.enemies[i]
      if (!e || e.hp <= 0 || dist(p, e.pos) > 27 || e.boss) {
        b.hidden = true
        return
      }
      const v = e.pos.clone()
      v.y += 2.1
      v.project(camera)
      b.hidden =
        v.z > 1 || v.z < 0 || v.y > 0.88 || (v.x > -0.37 && v.x < -0.06 && v.y < 0.19 && v.y > -0.65)
      b.style.left = (1 + v.x) * 50 + '%'
      b.style.top = (1 - v.y) * 50 + '%'
      b.firstChild.style.width = clamp(e.hp / e.max) * 100 + '%'
    })
  }
  let terrain
  function map() {
    if (!terrain) {
      const c = document.createElement('canvas')
      c.width = c.height = 352
      const ctx = c.getContext('2d')
      for (let i = 0; i < c.width; i++)
        for (let j = 0; j < c.height; j++) {
          const x = i * 2 - 352,
            z = j * 2 - 352
          if (Math.hypot(x, z) > 340) continue
          const h = height(x, z),
            s = height(x + 2, z + 2) - h
          const v = clamp(Math.round(39 + h * 0.52 - s * 7 + (Math.abs(h % 4) < 0.4 ? 12 : 0)), 15, 130)
          ctx.fillStyle =
            fault(x, z) < 1 ? '#b7663e' : 'rgb(' + v + ',' + v * 0.95 + ',' + v * 0.86 + ')'
          ctx.fillRect(i, j, 1, 1)
        }
      terrain = c.toDataURL()
    }
    const { found, broken } = battle.data()
    const marker = (x, z, text, color) =>
      `<span style="left:${50 + x / 7.04}%;top:${50 + z / 7.04}%;color:${color}">${text}</span>`
    return `<div class="cartography" style="background-image:url(${terrain})">${sites.map(({ x, z }, i) => marker(x, z, broken.includes(i) || (i === 3 && state.won) ? '✓' : label[i], '#ffbc76')).join('')}${relics.map(([x, z], i) => (found.includes(i) ? '' : marker(x, z, '◆', '#71ffd0'))).join('')}${marker(state.p.x, state.p.z, '<b style="transform:rotate(' + state.yaw + 'rad)">▲</b>', '#fff')}</div>
   <div class="legend">${sites.map(({ name }, i) => '<span>' + label[i] + '　' + name + '</span>').join('')}<span style="color:#71ffd0">◆　Relic</span><span>▲　Doom</span></div>`
  }
  return {
    bind,
    draw,
    message,
    reset,
    clear,
    stick,
    map,
    toggle() {
      hidden = !hidden
    },
  }
}
