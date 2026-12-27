import {playerOf, videoIdOf, watchOf} from './videos';

export type Page = {kind: 'start'} | {kind: '21vek'} | {kind: 'garfield'} | {kind: 'weather'} | {kind: 'search'; query: string} | {kind: 'link'; url: string} | {kind: 'video'; id: string};
export const SITES = {'21vek': 'https://www.21vek.by/', garfield: 'https://garfield.by/'} as const;
/** Што напісана ў радку адраса на гэтай старонцы. */
export const addressOf = (page: Page) => (page.kind === 'start' ? '' : page.kind === '21vek' ? '21vek.by' : page.kind === 'garfield' ? 'garfield.by' : page.kind === 'weather' ? 'надвор\'е ў Кракаве' : page.kind === 'search' ? page.query : page.kind === 'video' ? watchOf(page.id) : page.url);

const SITE = /^(?:https?:\/\/)?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+(?::\d+)?(?:[/?#]\S*)?$/iu;
/** Старонка паводле таго, што набралі ў радку: закладка, відэа, сайт ці пошук. */
export const pageFor = (text: string): Page => {
  const query = text.trim();
  if (!query) return {kind: 'start'};
  if (/21\s*(?:vek|век)/i.test(query)) return {kind: '21vek'};
  if (/^(?:https?:\/\/)?(?:www\.)?garfield(?:\.by\S*)?$|^гарф[іи]лд(?:\s*by|\.by)?$/i.test(query)) return {kind: 'garfield'};
  if (/^(?:надвор|погода|weather)/i.test(query) && /крак|krak|^\S+$/i.test(query)) return {kind: 'weather'};
  const id = videoIdOf(query);
  if (id) return {kind: 'video', id};
  if (SITE.test(query) && URL.canParse(query.startsWith('http') ? query : `https://${query}`)) return {kind: 'link', url: new URL(query.startsWith('http') ? query : `https://${query}`).href};
  return {kind: 'search', query};
};

/** Гэтыя сайты дакладна не дазваляюць паказваць сябе ўнутры іншай старонкі. */
const SHY = /(?:^|\.)(?:youtube\.com|google\.[a-z.]+|facebook\.com|instagram\.com|x\.com|github\.com|onliner\.by|allegro\.pl|duckduckgo\.com)$/;
/** Сапраўдны адрас старонкі для звычайнай укладкі. null — старонка ёсць толькі ў гульні. */
export const realOf = (page: Page): string | null => {
  if (page.kind === 'weather') return null;
  if (page.kind === '21vek' || page.kind === 'garfield') return SITES[page.kind];
  if (page.kind === 'video') return watchOf(page.id);
  if (page.kind === 'link') return page.url;
  return page.kind === 'search' ? `https://www.google.com/search?q=${encodeURIComponent(page.query)}` : 'https://www.google.com/';
};
/** Што паказаць у акне Chrome. null — сайт адкрываецца толькі ў новай укладцы ці старонка гульнявая. igu=1 — Google, які дазваляе сябе ўбудаваць. */
export const frameOf = (page: Page): string | null => {
  if (page.kind === 'start') return 'https://www.google.com/webhp?igu=1&hl=be';
  if (page.kind === 'search') return `https://www.google.com/search?igu=1&hl=be&q=${encodeURIComponent(page.query)}`;
  if (page.kind === 'video') return playerOf(page.id);
  return page.kind === 'link' && page.url.startsWith('https:') && !SHY.test(new URL(page.url).hostname) ? page.url : null;
};
/** Старонка адкрываецца толькі ў сапраўднай укладцы. */
export const isOutside = (page: Page) => page.kind !== 'weather' && frameOf(page) === null;
