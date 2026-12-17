export const pages = ['主题', '字号']

export function open(page, saved, write) {
  if (!pages.includes(page)) throw Error('Unknown page')
  let draft = saved
  return {
    confirmChild(value) { draft = value },
    cancel() { return draft },
    save() { write(draft) },
  }
}
