let ctx, master, bed, noise
export function volume(v) {
  if (!ctx && v > 0) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const wind = ctx.createBufferSource()
    wind.buffer = noise
    wind.loop = true
    bed = ctx.createBiquadFilter()
    bed.frequency.value = 340
    wind.connect(bed).connect(master)
    wind.start()
    for (const f of [55, 82.41, 110.35, 164.82, 220]) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        l = ctx.createOscillator(),
        a = ctx.createGain()
      o.frequency.value = f
      l.frequency.value = 0.025 + Math.random() * 0.07
      g.gain.value = a.gain.value = 5 / f
      l.connect(a).connect(g.gain)
      o.connect(g).connect(master)
      l.start()
      o.start()
    }
  }
  if (ctx) {
    ctx.resume().catch(() => {})
    master.gain.setTargetAtTime(v * 0.44, ctx.currentTime, 0.09)
  }
}
export function sound(type) {
  if (!ctx) return
  const t = ctx.currentTime
  function play(f, end, d, v, wave = 'sine', delay = 0) {
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      start = t + delay
    o.type = wave
    o.frequency.setValueAtTime(f, start)
    o.frequency.exponentialRampToValueAtTime(end, start + d)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(v, start + 0.012)
    g.gain.exponentialRampToValueAtTime(0.001, start + d)
    o.connect(g).connect(master)
    o.start(start)
    o.stop(start + d)
  }
  if (type === 'move') play(620, 470, 0.11, 0.13)
  if (type === 'select' || type === 'seal') {
    play(147, 146, 1.8, 0.32)
    play(440, 440, 1.7, 0.14, 'sine', 0.1)
    play(659, 660, 2, 0.1, 'sine', 0.23)
  }
  if (type === 'bolt') {
    play(1100, 56, 0.27, 0.25, 'triangle')
    play(130, 23, 0.33, 0.32)
  }
  if (type === 'ward' || type === 'fly') {
    play(109, 660, 0.8, 0.25)
    play(155, 880, 1.2, 0.12)
  }
  if (type === 'hit') play(93, 29, 0.27, 0.48, 'triangle')
  if (['nova', 'blink', 'powers', 'thunder'].includes(type)) {
    const s = ctx.createBufferSource(),
      b = ctx.createBiquadFilter(),
      g = ctx.createGain(),
      dur = type === 'blink' ? 0.5 : 2.2
    s.buffer = noise
    b.frequency.value = type === 'thunder' ? 260 : 1500
    b.frequency.exponentialRampToValueAtTime(35, t + dur)
    g.gain.value = 1
    g.gain.exponentialRampToValueAtTime(0.005, t + dur)
    s.connect(b).connect(g).connect(master)
    s.start()
    s.stop(t + dur)
    play(80, 23, dur, 0.68, 'triangle')
  }
}
