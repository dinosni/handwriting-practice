type Child = Node | string | null

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children.filter(c => c !== null))
  return node
}

export const button = (label: string, onclick: () => void, className = '') => h('button', { type: 'button', onclick, className }, label)
