type Child = Node | string;
/** Элемент з тэкстам: усё, што набраў гулец, ідзе на старонку толькі як тэкст. */
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
export const link = (href: string, text: string) => el('a', {href, target: '_blank', rel: 'noopener noreferrer', textContent: text});

/** Сапраўдны плэер YouTube. Без адраса гульні (referrer) ён адмаўляецца іграць. */
export const playerFrame = (src: string, title: string) => el('iframe', {src, title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin'});
