// The offline bundle embeds files while the hosted build loads them on demand.
export function art(name) {
  return import.meta.env.MODE === 'offline' ? window.localArt[name] : './art/' + name
}
