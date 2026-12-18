import { chapters } from './chapters'
const key = 'doom-testament-v1'
let memory
export function checkpoint() {
  let mark = memory
  if (!mark)
    try {
      mark = JSON.parse(localStorage.getItem(key))
    } catch {}
  const { chapter, step } = mark || {}
  if (
    Number.isInteger(chapter) &&
    Number.isInteger(step) &&
    (chapters[chapter]?.steps[step] || (chapter === chapters.length && step === 0))
  )
    return mark
  return { chapter: 0, step: 0 }
}
export function remember(chapter, step) {
  const last = checkpoint()
  // Replaying a memory can never move the highest unlocked checkpoint backwards.
  if (chapter < last.chapter || (chapter === last.chapter && step < last.step)) return true
  memory = { chapter, step }
  try {
    localStorage.setItem(key, JSON.stringify(memory))
    return true
  } catch {
    return false
  }
}
