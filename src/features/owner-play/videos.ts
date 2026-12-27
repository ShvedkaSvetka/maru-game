export type Video = {id: string; title: string};
/** Паліца на тэлевізары: сапраўдныя відэа з YouTube. Першае YouTube уключае сам, калі доўга выбіраць. */
export const VIDEOS: readonly Video[] = [
  {id: 'mBMfi2TGv90', title: 'Новая битва экстрасенсов'},
  {id: 'Cn2f2gg8qD0', title: 'Імбірныя пернікі'},
  {id: '8olun9Udw68', title: 'Ёга для спіны, 15 хвілін'},
  {id: 'S7dSux2uhvo', title: 'Птушкі і вавёркі для катоў: 10 гадзін'},
  {id: 'RmHEqCBtUDI', title: 'Чорныя дзіры простымі словамі'},
  {id: '8tIeQb_b4Oo', title: 'Чым і як вычэсваць ката'},
  {id: 'rbW4-x6vJmk', title: 'Цягнік праз заснежаныя Альпы'},
  {id: 'UCivIPk7Mx0', title: 'Мультфільм «Дзед» па-беларуску'},
];

const ID = /^[\w-]{11}$/;
const HOSTS = /^(?:(?:www|m|music)\.)?(?:youtube\.com|youtube-nocookie\.com)$/;
/** Нумар відэа са спасылкі на YouTube. null — гэта не спасылка на відэа. */
export const videoIdOf = (text: string): string | null => {
  const address = text.trim();
  const full = /^https?:\/\//i.test(address) ? address : `https://${address}`;
  if (!URL.canParse(full)) return null;
  const {hostname, pathname, searchParams} = new URL(full);
  const [, first, second] = pathname.split('/');
  const id = hostname === 'youtu.be' ? first : !HOSTS.test(hostname) ? null : first === 'watch' ? searchParams.get('v') : ['shorts', 'live', 'embed'].includes(first) ? second : null;
  return id && ID.test(id) ? id : null;
};
export const playerOf = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`;
export const pictureOf = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
export const watchOf = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const searchOf = (query: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
