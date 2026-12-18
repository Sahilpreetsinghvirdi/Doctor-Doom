import { acts, chapters } from './chapters'
import { icon } from './icons'
import { checkpoint } from './checkpoint'
import './chronicle.css'

export const folio = (n) => String(n + 1).padStart(2, '0')
const era = (i) => ['I', 'II', 'III', 'IV', 'V'][Math.floor(i / 4)] + '　' + acts[Math.floor(i / 4)]
const byline = (c) => '<small class="source">Reading guide　·　' + c.source + '</small>'
export function chronicle(panel, dialog, launch) {
  const save = checkpoint()
  let cursor = Math.min(save.chapter, chapters.length - 1)
  const list = chapters
    .map(
      (c, i) =>
        (i % 4 === 0 ? '<h4>' + era(i) + '</h4>' : '') +
        '<button data-index="' +
        i +
        '" ' +
        (i > save.chapter ? 'disabled' : '') +
        '><small>' +
        folio(i) +
        '</small>' +
        c.title +
        '<i>' +
        (i < save.chapter ? '✓' : i === save.chapter ? '◆' : '') +
        '</i></button>',
    )
    .join('')
  dialog(
    'The Last Testament',
    '<div class="library"><section class="spine" aria-label="Chapters">' +
      list +
      '</section><article class="leaf"></article></div>',
  )
  panel.classList.add('volume')
  const spine = panel.querySelector('.spine')
  const leaf = panel.querySelector('.leaf')
  function select(i) {
    if (i < 0 || i >= chapters.length || i > save.chapter) return
    cursor = i
    const c = chapters[i],
      replay = i < save.chapter,
      step = replay ? 0 : save.step
    const buttons = spine.querySelectorAll('button')
    buttons.forEach((b, j) => b.setAttribute('aria-current', String(i === j)))
    const b = buttons[i]
    if (
      b.offsetTop < spine.scrollTop + 38 ||
      b.offsetTop + b.offsetHeight > spine.scrollTop + spine.clientHeight
    )
      spine.scrollTop = b.offsetTop - spine.clientHeight * 0.34
    const action = replay
      ? 'Replay chapter'
      : step
        ? 'Resume chapter'
        : i
          ? 'Begin chapter'
          : 'Begin story'
    leaf.innerHTML = `<div class="folio">Chapter ${folio(i)} / ${chapters.length}　·　${c.place}</div>
  <h3>${c.title}</h3><p>${c.opening}</p>
  ${byline(c)}
  <div class="task"><small>Objective ${step + 1} / ${c.steps.length}</small>${c.steps[step].name}</div>
  <button class="action">${icon(replay ? 'restart' : 'enter')}${action}</button>
  <small class="guide">${replay ? 'Your furthest checkpoint is safe.' : 'Follow the gold diamond. Hold T to recall your objective.'}</small>`
    leaf.querySelector('button').onclick = () => launch({ chapter: i, step, replay })
    if (innerWidth > 680) leaf.querySelector('button').focus({ preventScroll: true })
  }
  spine.onclick = (e) => {
    const b = e.target.closest('button')
    if (b) select(+b.dataset.index)
  }
  panel.onkeydown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      select(cursor + (e.key === 'ArrowDown' ? 1 : -1))
    }
  }
  select(cursor)
}
export function conclusion(s, action) {
  const last = s.chapter === chapters.length - 1
  const controls =
    last || s.replay
      ? action('story', 'book', 'Chapter select')
      : action('story', 'enter', 'Next chapter')
  return `<div class="folio">${last ? 'The end · The Last Testament' : 'Chapter ' + folio(s.chapter) + ' complete'}</div>
 <p>${s.book.ending}</p>${byline(s.book)}
 ${last ? '<div class="epilogue">All twenty memories unlocked</div>' : ''}
 ${controls}${action('home', 'home', 'Main menu')}`
}
