import { Vector3 } from 'three'
import { chapters } from './chapters'
import { remember } from './checkpoint'
import { storyStage } from './story-stage'
import { sound } from './audio'
import { dist, fault, TAU } from './terrain'
import { powers } from './icons'

export function buildCampaign(state, battle, hud, onPause) {
  const { p, world, keys } = state
  let stage,
    interact = false
  // Find dry, navigable ground for each prop and for the player on restart.
  function point([cx, cz, alt = 0]) {
    for (let i = 0; i < 1000; i++) {
      const r = 1.1 * Math.sqrt(i),
        a = 2.4 * i
      const x = cx + Math.cos(a) * r,
        z = cz + Math.sin(a) * r
      if (!alt && fault(x, z) < 2.8) continue
      const y = world.surface(x, z) + alt
      if (
        world.colliders.some(
          (c) => y < c.top + 1 && Math.hypot(c.x - x, c.z - z) < c.r + (alt ? 4 : 2.1),
        )
      )
        continue
      return new Vector3(x, y, z)
    }
    throw Error('Unreachable memory at ' + cx + ',' + cz)
  }
  function persist(s) {
    if (!s.replay && !remember(s.chapter + (s.complete ? 1 : 0), s.complete ? 0 : s.step))
      hud.message('Storage unavailable · Progress lasts for this session', 4)
  }
  function start(save) {
    state.story = null
    if (!save) {
      stage?.setSky()
      return
    }
    stage ??= storyStage(state)
    const book = chapters[save.chapter]
    const s = (state.story = {
      chapter: save.chapter,
      step: save.step,
      replay: save.replay,
      book,
      ash: stage.setSky(book.sky),
      snow: book.sky === 'snow',
    })
    const prev = book.steps[s.step - 1]
    const from = prev?.route?.at(-1) ?? (prev ? [prev.x, prev.z] : book.start)
    p.copy(point(from.slice(0, 2)))
    setup(s)
    state.yaw = Math.atan2(s.goal.x - p.x, p.z - s.goal.z)
  }
  function mark(s) {
    s.goal = s.points[s.gate]
    s.goal.name = s.task.name
    stage.place(s.goal, s.task)
  }
  function setup(s) {
    const task = s.book.steps[s.step]
    Object.assign(s, {
      task,
      points: (task.route || [[task.x, task.z]]).map(point),
      gate: 0,
      reenter: false,
      elapsed: 0,
      progress: 0,
      locks: 0,
      core: null,
      wave: 0,
      phase: undefined,
      prompt: '',
      status: '',
      started: state.time,
    })
    interact = false
    battle.reset()
    mark(s)
    if (task.kind === 'fight') battle.encounter(s.goal, task.n, task.hp)
    persist(s)
  }
  function advance(s) {
    const origin = s.goal.clone()
    if (s.task.kind !== 'flight') origin.y += 1.5
    if (s.step + 1 === s.book.steps.length) {
      s.complete = true
      persist(s)
      sound('seal')
      onPause('chapter')
      return
    }
    s.step++
    setup(s)
    battle.burst(origin, 0x5affac, 5)
    sound('seal')
  }
  function wave(s) {
    const n = Math.ceil(s.task.n / 2)
    battle.encounter(s.goal, s.wave === 0 ? n : s.task.n - n)
    s.wave++
  }
  function tick(dt) {
    const s = state.story
    if (!s || s.complete || state.dead || state.hp <= 0) return
    const { goal: g, task: t } = s
    const d = p.distanceTo(g),
      near = d < 5
    const fly = t.kind === 'flight'
    const use = interact && !state.wheel
    interact = false
    s.prompt = ''
    s.status = Math.round(d) + ' m'
    s.near = near
    s.elapsed += dt
    let done = false
    if (!near && !fly) {
      s.progress = 0
      if (state.fly && dist(g, p) < 7 && g.y < p.y - 3) s.prompt = 'Space  ·  Land at the marker'
    }
    if (fly) {
      if (s.gate > 0 && s.elapsed > t.limit) {
        s.gate = 0
        mark(s)
        s.reenter = p.distanceTo(s.goal) < 6
        hud.message('Time slipped away · Return to the first ring', 3)
        return
      }
      if (d >= 6) s.reenter = false
      const dy = g.y - p.y
      const adjust = Math.abs(dy) > 5 && dist(g, p) < 35
      s.prompt = !state.fly
        ? 'Space  ·  Take flight'
        : adjust
          ? (dy > 0 ? 'Z  ·  Rise' : 'X  ·  Descend') + ' ' + Math.round(Math.abs(dy)) + ' m'
          : s.gate === 0
            ? 'Fly through the ring   ·   Shift to boost'
            : ''
      s.status =
        'Ring ' +
        (s.gate + 1) +
        ' / ' +
        s.points.length +
        '   ·   ' +
        s.status +
        (s.gate ? '   ·   ' + Math.ceil(t.limit - s.elapsed) + ' s' : '')
      if (s.reenter) s.prompt = 'Leave the ring, then fly through to restart'
      if (state.fly && !s.reenter && d < 6) {
        if (!s.gate) s.elapsed = 0
        s.gate++
        if (s.gate === s.points.length) done = true
        else {
          battle.burst(g, 0x5affac, 6)
          sound('fly')
          mark(s)
        }
      }
    } else if (t.kind === 'fight' || t.kind === 'defend') {
      const defending = t.kind === 'defend'
      if (defending && !s.core && d < 15) {
        s.core = { pos: g, hp: 100 }
        wave(s)
      }
      const count = battle.enemies.filter((e) => e.hp > 0).length
      if (s.core) {
        if (!s.core.hp) {
          setup(s)
          hud.message('The light fell · Defend it again', 3)
          return
        }
        s.status = 'Wave ' + s.wave + ' / 2   ·   Integrity ' + s.core.hp + '%'
        s.prompt =
          d > 10
            ? 'Move within 10 m to shield the light'
            : 'E  ·  Reflect attacks     /     Fire to strike'
        if (!count) {
          if (s.wave === 2) done = true
          else wave(s)
        }
      } else if (!defending) {
        s.status = count + ' remaining   ·   ' + s.status
        done = !count
      }
    } else if (near) {
      if (t.kind === 'take') {
        s.prompt = 'Hold G   ·   ' + t.name
        const held = keys.has('KeyG') && !state.wheel
        s.progress = held ? Math.min(1, s.progress + dt / (t.offering ? 4 : 1.05)) : 0
        if (held) {
          state.cast = 0.62
          state.spell = 4
          if (t.offering) {
            state.hp = Math.max(1, Math.min(state.hp, 100 * (1 - s.progress)))
            if (state.time >= (s.pulseAt || 0)) {
              const light = g.clone().add(new Vector3(0, 2 + 1.5 * s.progress, 0))
              battle.arc(state.hero.hand.getWorldPosition(new Vector3()), light, 0x5affac, 0.04, true)
              s.pulseAt = state.time + 0.14
              if (s.progress < 0.02) sound('ward')
            }
          }
        }
        done = s.progress >= 1
      } else if (t.kind === 'tune') {
        s.phase = (s.elapsed * (0.44 + s.locks * 0.08)) % 1
        s.aligned = Math.abs(s.phase - 0.5) <= 0.117
        s.prompt = 'G  ·  Lock inside the gold band     ' + s.locks + ' / 3'
        if (use) {
          if (s.aligned) {
            s.locks++
            s.elapsed = 0
            sound('fly')
            battle.burst(g, 0x5affac, 2.5)
            done = s.locks === 3
          } else {
            sound('hit')
            s.missUntil = state.time + 0.28
          }
        }
      } else if (t.kind === 'cast') {
        const spell = powers[t.spell]
        const wait = battle.cd[t.spell]
        s.prompt = spell[1] + '   ·   ' + spell[2] + (wait > 0 ? '    ' + Math.ceil(wait) + ' s' : '')
        done = state.usedAt >= s.started && state.used === t.spell && state.time - state.usedAt < 0.17
      }
    }
    stage.animate(state.time, s.phase, t.offering ? s.progress : 0)
    if (done) advance(s)
  }
  return {
    start,
    tick,
    press() {
      interact = true
    },
  }
}
