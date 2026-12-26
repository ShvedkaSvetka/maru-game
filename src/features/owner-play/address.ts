export type Page = {kind: 'start'} | {kind: '21vek'} | {kind: 'garfield'} | {kind: 'weather'} | {kind: 'search'; query: string} | {kind: 'link'; url: string};
/** Што напісана ў радку адраса на гэтай старонцы. */
export const addressOf = (page: Page) => (page.kind === 'start' ? '' : page.kind === '21vek' ? '21vek.by' : page.kind === 'garfield' ? 'garfield.by' : page.kind === 'weather' ? 'надвор\'е ў Кракаве' : page.kind === 'search' ? page.query : page.url);

const SITE = /^(?:https?:\/\/)?[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+(?::\d+)?(?:[/?#]\S*)?$/iu;
/** Старонка паводле таго, што набралі ў радку: закладка, сайт ці пошук. */
export const pageFor = (text: string): Page => {
  const query = text.trim();
  if (!query) return {kind: 'start'};
  if (/21\s*(?:vek|век)/i.test(query)) return {kind: '21vek'};
  if (/^(?:https?:\/\/)?(?:www\.)?garfield(?:\.by\S*)?$|^гарф[іи]лд(?:\s*by|\.by)?$/i.test(query)) return {kind: 'garfield'};
  if (/^(?:надвор|погода|weather)/i.test(query) && /крак|krak|^\S+$/i.test(query)) return {kind: 'weather'};
  if (SITE.test(query) && URL.canParse(query.startsWith('http') ? query : `https://${query}`)) return {kind: 'link', url: new URL(query.startsWith('http') ? query : `https://${query}`).href};
  return {kind: 'search', query};
};
