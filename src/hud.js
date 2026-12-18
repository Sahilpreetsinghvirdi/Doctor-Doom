import './hud.css'
import { dist, sites, clamp } from './terrain'
import { icon } from './icons'
import { createRadar } from './radar'
import { powerWheel } from './wheel'
export function makeHud(target, state, battle, onPause) {
  const el = document.createElement('div')
  el.id = 'hud'
  target.append(el)
  const $ = (s) => el.querySelector(s)
  el.innerHTML = `
 <div class="vignette"></div><div class="pain"></div>
 <div class="look mobile"></div>
 <div class="readout">
   <button id="worldmap" aria-label="World map"><canvas></canvas></button>
   <div class="telemetry"></div>
 </div>
 <div class="quest">
   <div class="mission"><i></i><em></em><i></i></div>
   <b></b><span></span>
 </div>
 <button class="mobile" id="pause" title="Pause · Esc" aria-label="Pause">${icon('pause')}</button>
 <div class="story-cue" hidden><span></span><div class="beat"><i></i></div></div>
 <button class="mobile" data-hold="KeyG" id="storyUse" hidden>G</button>
 <div id="boss" hidden><span>Tempest Regent</span><div><i></i></div></div>
 <div class="reticle"><i></i></div><div class="bars"></div>
 <div class="toast"></div>
 <div class="mobile pad"><i></i></div>
 <div class="mobile touchkeys">
   <button id="openWheel" aria-label="Powers"><svg viewBox="0 0 32 32">${Array.from({ length: 6 }, (_, i) => '<path transform="rotate(' + i * 60 + ' 16 16)" d="M11 5Q16 3 21 5L18 11Q16 10 14 11Z"/>').join('')}</svg></button>
   <button data-power="5" aria-label="Toggle flight">${icon('fly')}</button>
   <button data-hold="KeyJ" aria-label="Gauntlet Arc">${icon('bolt')}</button>
   <div id="flight"><button data-hold="KeyZ" aria-label="Ascend">↑</button><button data-hold="KeyX" aria-label="Descend">↓</button></div>
 </div>
 <button class="mobile" data-hold="ShiftLeft" id="boost" aria-label="Boost">${icon('blink')}</button>`
  const radar = createRadar($('#worldmap canvas'), state, battle)
  const stick = { x: 0, y: 0 }
  let wheel,
    expiry = -1,
    hidden = false,
    dragging = null,
    refresh = true
  const bars = Array.from({ length: 25 }, () => {
    const bar = document.createElement('div')
    bar.innerHTML = '<i></i>'
    bar.hidden = true
    $('.bars').append(bar)
    return bar
  })
  function bind(press, look) {
    wheel = powerWheel(el, state, battle, press)
    $('#worldmap').onclick = () => onPause('map')
    $('#pause').onclick = () => onPause()
    $('#openWheel').onclick = () => {
      press('move')
      wheel.open('touch')
    }
    $('[data-power="5"]').onpointerdown = (e) => {
      e.preventDefault()
      press('Space')
    }
    for (const b of el.querySelectorAll('[data-hold]')) {
      b.onpointerdown = (e) => {
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        state.keys.add(b.dataset.hold)
        press(b.dataset.hold)
      }
      b.onlostpointercapture = () => state.keys.delete(b.dataset.hold)
    }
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
    pad.onlostpointercapture = releaseStick
    const view = $('.look')
    view.onpointerdown = (e) => {
      view.setPointerCapture(e.pointerId)
      dragging = e
    }
    view.onpointermove = (e) => {
      if (!dragging) return
      look((e.clientX - dragging.clientX) * 2, (e.clientY - dragging.clientY) * 2)
      dragging = e
    }
    view.onlostpointercapture = () => (dragging = null)
  }
  function releaseStick() {
    stick.x = stick.y = 0
    $('.pad i').style.transform = ''
  }
  function clear() {
    releaseStick()
    dragging = null
    wheel?.close()
  }
  function message(s, ttl = 2) {
    $('.toast').textContent = s
    expiry = state.time + ttl
  }
  function reset() {
    hidden = false
    refresh = true
    expiry = -1
    clear()
  }
  function draw(spin) {
    const { p, camera, time, keys } = state
    const touch = !!state.prefs.touch
    const s = state.story
    const tracking =
      keys.has('KeyT') ||
      touch ||
      !!(s && (time - s.started < 5.5 || s.core || (s.task.route && s.gate)))
    el.classList.toggle('in-story', !!s)
    el.classList.toggle('touch', touch)
    el.classList.toggle('tracking', tracking && !state.wheel)
    $('#worldmap').tabIndex = touch ? 0 : -1
    $('.telemetry').textContent = Math.ceil(state.hp) + ' HP'
    const focus = state.aim || keys.has('KeyC')
    el.classList.toggle('clean', hidden && !state.wheel)
    el.classList.toggle('intro', spin > 0.08 && !state.wheel)
    el.classList.toggle('choosing', !!state.wheel)
    if (hidden && !state.wheel) return
    wheel.tick()
    const { broken, found } = battle.data(),
      obj = battle.objective(),
      index = sites.indexOf(obj)
    const boss = battle.enemies.find((e) => e.boss && e.hp > 0)
    const d = obj ? dist(obj, p) : 0
    const guards = battle.enemies.filter((e) => e.site === index && e.hp > 0).length
    radar.render(obj, found, broken, refresh)
    refresh = false
    const cue = $('.story-cue')
    cue.hidden = !s?.prompt || state.wheel
    $('#storyUse').hidden = !(s?.near && ['take', 'tune'].includes(s.task.kind))
    $('#boss span').textContent = s?.task.boss || 'Tempest Regent'
    if (s) {
      $('.mission em').textContent =
        'Ch. ' + String(s.chapter + 1).padStart(2, '0') + '　·　' + s.book.title
      $('.quest b').textContent = s.task.name
      $('.quest span').textContent = s.status
      if (!cue.hidden) {
        $('.story-cue span').textContent = s.prompt
        const bar = $('.beat')
        const tune = s.task.kind === 'tune'
        bar.hidden = !tune && s.task.kind !== 'take'
        if (!bar.hidden) {
          bar.classList.toggle('timing', tune)
          bar.classList.toggle('miss', time < s.missUntil)
          $('.beat i').style.left = tune ? 100 * s.phase + '%' : '0'
          $('.beat i').style.width = tune ? '3px' : 100 * s.progress + '%'
        }
      }
    } else {
      $('.mission em').textContent = state.won
        ? 'Free roam'
        : broken.length < 3
          ? 'Seals   ' + broken.length + ' / 3'
          : 'Final encounter'
      $('.quest b').textContent = obj ? obj.name : 'The Ashlands'
      $('.quest span').textContent = !obj
        ? found.length + ' / 7 relics'
        : index < 3 && d < 35
          ? guards
            ? guards + ' sentinel' + (guards === 1 ? '' : 's') + ' left'
            : 'Approach the seal'
          : index === 3 && d < 42
            ? 'Defeat the Tempest Regent'
            : (index === 3 ? 'Reach the throne' : 'Break the seal') + '　·　' + Math.round(d) + ' m'
    }
    $('.quest').classList.toggle('dim', !!focus && touch)
    const recall = s && (time - s.started < 6 || keys.has('KeyT')) && time >= expiry
    if (recall) $('.toast').textContent = s.task.line
    $('.toast').classList.toggle('show', time < expiry || !!recall)
    $('.toast').classList.toggle('voice', !!recall)
    $('.pain').style.opacity = state.hit
    $('#flight').hidden = !state.fly
    $('[data-power="5"]').classList.toggle('active', state.fly)
    $('.reticle').classList.toggle('focus', !!focus)
    $('.reticle').classList.toggle('show', focus || (state.spell === 0 && state.cast > 0.34))
    $('#boss').hidden = !boss || dist(boss.pos, p) > 62
    if (boss) $('#boss i').style.width = (100 * boss.hp) / boss.max + '%'
    bars.forEach((b, i) => {
      const e = battle.enemies[i]
      if (!e || e.hp <= 0 || dist(p, e.pos) > 27 || e.boss || !focus || e.hp === e.max) {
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
  return {
    bind,
    draw,
    message,
    reset,
    clear,
    stick,
    map: radar.map,
    get wheel() {
      return wheel
    },
    toggle() {
      hidden = !hidden
    },
  }
}
