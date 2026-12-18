const paths = {
  power: 'M12 2v10M7 5a9 9 0 1 0 10 0',
  book: 'M12 5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4Q17 2 12 5v15M6 7l3 1M6 10l3 1m6-3 3-1m-3 4 3-1',
  pause: 'M8 5v14M16 5v14',
  enter: 'M12 1l9 11-9 11L3 12z M12 5l2 8-2 5-2-5z M6 12h4m4 0h4',
  powers:
    'M12 1c0 5-6 6-4 12-2-1-3-3-3-4-5 12 6 14 7 14 6-1 12-8 6-16q1 4-2 5c2-5-2-9-4-11z M12 13c0 2-6 6 0 10 5-3 1-8 0-10z',
  controls:
    'M3 2l3 1 13 14-2 2L3 6z M21 2l-3 1-5 6 2 2 6-5z M9 13l-4 4 2 2 4-4M14 20l6-6M4 14l6 6m-5-1-3 3m17-3 3 3',
  settings:
    'M10 2h4l.7 3 2 .9 2.7-1.3L22 8l-2 2 .1 3 2.1 2-2 3.5-3-.6-2.2 1.3-.7 2.8H10l-.7-3-2.4-1.2-2.7.8L2 15l2.2-2v-2.5L2 8l2.5-3.5 2.8 1.2L9.4 5z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  muted: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8m3-11q6 7 0 14',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  close: 'M5 5l14 14M19 5L5 19',
  bolt: 'M15 1L4 14h7l-2 9 11-14h-7z',
  ward: 'M12 2l9 4-2 10-7 6-7-6L3 6z M12 6l4 4-4 7-4-7z',
  blink: 'M3 4l8 8-8 8m6-16 8 8-8 8m6-16 8 8-8 8',
  nova: 'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z M4 4l4 2m12-2-4 2M4 20l4-2m12 2-4-2',
  fly: 'M11 20l-2-9-8-7 7 2 4 4 4-4 7-2-8 7-2 9z M2 9l4 3 2 5m14-8-4 3-2 5',
  home: 'M2 11L12 2l10 9m-17-1v11h5v-7h4v7h5V10',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  restart: 'M3 3v7h7 M3 10a9 9 0 1 1 1 7',
}
export const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
export const powers = [
  ['bolt', 'LMB', 'Gauntlet Arc', 'Hold to fire. Strikes jump between nearby enemies.'],
  ['blink', 'Q', 'Rift Step', 'Slip through danger and burn foes in your wake.'],
  ['ward', 'E', 'Latverian Aegis', 'Reflect incoming shots for four seconds.'],
  ['nova', 'R', 'Doomfall', 'Call down a meteor on your target or the ground ahead.'],
  ['powers', 'F', 'Soul Harvest', 'Release a wave of sorcery. Restores health for each foe hit.'],
  ['fly', 'Space', 'Armor Flight', 'Toggle flight. Rise above the ruins and cross lava safely.'],
]
