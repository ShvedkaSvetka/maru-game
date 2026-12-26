import type {Cargo} from '../curiosities';
import {addressOf, pageFor} from './address';
import type {Page} from './address';
import type {Store} from './notes';
import {answerOf, countWords, ENOUGH, loadReport, saveReport, typeAsCat} from './report';
import {askWeather, degrees} from './weather';

type Child = Node | string;
/** Элемент з тэкстам: усё, што набраў гулец, ідзе на старонку толькі як тэкст. */
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]) => {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
};
const link = (href: string, text: string) => el('a', {href, target: '_blank', rel: 'noopener noreferrer', textContent: text});

/** cargo — што прывязе кур'ер. Без яго тавар ужо разабралі. */
type Goods = {name: string; price: string; picture: string; cargo?: Cargo};
type Shop = {title: string; slogan: string; site: string; goods: readonly Goods[]};
const SHOPS: Record<'21vek' | 'garfield', Shop> = {
  '21vek': {title: '21vek.by', slogan: 'Усё для дома перад Новым годам', site: 'https://www.21vek.by/', goods: [
    {name: 'Набор цацак для катоў', price: '19,90 р.', picture: '🧶', cargo: 'toys'}, {name: 'Пыласос ад поўсці', price: '399 р.', picture: '🧹'},
    {name: 'Чайнік, які кот не скіне', price: '89 р.', picture: '🫖'}, {name: 'Клавіятура з замком', price: '120 р.', picture: '⌨️'},
  ]},
  garfield: {title: 'garfield.by', slogan: 'Зоакрама для Марусі і Цімкі', site: 'https://garfield.by/', goods: [
    {name: 'Корм, вялікая пачка', price: '42 р.', picture: '🐟', cargo: 'food'}, {name: 'Каціная мята', price: '7,50 р.', picture: '🌿', cargo: 'mint'},
    {name: 'Мышкі і мячыкі', price: '12 р.', picture: '🐭', cargo: 'toys'}, {name: 'Кіпцюрадралка', price: '65 р.', picture: '🪵'},
  ]},
};
/** Як часта кот на клавіятуры нешта набірае, секунды. */
const CAT_TYPING = 1.6;

type World = {store: Store; /** Замова ў краме. */ onOrder: (cargo: Cargo) => void; /** Справаздача здадзеная. */ onSent: () => void; /** Хазяйка ўстае з-за кампутара. */ onClose: () => void};

/** Экран кампутара: працоўны стол, Хром і справаздача. */
export const createComputer = ({store, onOrder, onSent, onClose}: World) => {
  const panel = document.querySelector<HTMLDialogElement>('#computer')!;
  const part = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-${name}]`)!;
  const windows = {chrome: part('chrome'), report: part('report')};
  const [address, page, back, tab] = [part<HTMLInputElement>('address'), part('page'), part<HTMLButtonElement>('back'), part('tab')];
  const [text, words, answer, send] = [part<HTMLTextAreaElement>('text'), part('words'), part('answer'), part<HTMLButtonElement>('send')];
  type App = keyof typeof windows;

  const openApp = (app: App | null) => {
    for (const [name, element] of Object.entries(windows)) element.hidden = name !== app;
    part('desktop').hidden = app !== null;
    if (app === 'chrome') address.focus();
    else if (app === 'report') text.focus();
    else part<HTMLButtonElement>('open-chrome').focus();
  };

  // Хром
  let history: Page[] = [{kind: 'start'}];
  /** Нумар старонкі: адказ пра надвор'е, які спазніўся, не перапісвае іншую. */
  let visit = 0;
  const drawShop = ({title, slogan, site, goods}: Shop) => [
    el('p', {className: 'mark'}, 'Гульнёвая старонка: замовы толькі ў гульні, грошы не бяруць. Сапраўдны сайт: ', link(site, title)),
    el('h3', {textContent: title}), el('p', {textContent: slogan}),
    el('ul', {className: 'goods'}, ...goods.map(({name, price, picture, cargo}) => {
      const button = el('button', {type: 'button', textContent: cargo ? 'Замовіць' : 'Разабралі', disabled: !cargo});
      if (cargo) button.addEventListener('click', () => {
        onOrder(cargo);
        for (const other of page.querySelectorAll<HTMLButtonElement>('.goods button:not(:disabled)')) other.disabled = true;
        button.textContent = 'Замоўлена!';
        status.textContent = 'Кур\'ер ужо едзе: хутка пазвоніць у дзверы.';
      });
      return el('li', {}, el('span', {className: 'picture', textContent: picture, ariaHidden: 'true'}), el('b', {textContent: name}), el('span', {textContent: price}), button);
    })),
    status,
  ];
  const status = el('p', {role: 'status', className: 'status'});
  const drawWeather = async (number: number) => {
    page.replaceChildren(el('h3', {textContent: 'Кракаў'}), el('p', {role: 'status', textContent: 'Гляджу ў акно Кракава…'}));
    const weather = await askWeather();
    if (number !== visit) return;
    if (!weather) return page.replaceChildren(el('h3', {textContent: 'Кракаў'}), el('p', {textContent: 'Надвор\'е не загрузілася. Праверце інтэрнэт і адкрыйце закладку яшчэ раз.'}));
    page.replaceChildren(
      el('h3', {textContent: 'Кракаў'}), el('p', {className: 'now'}, el('b', {textContent: degrees(weather.now)}), ` ${weather.sky}, вецер ${weather.wind} км/г`),
      el('ul', {className: 'days'}, ...weather.days.map(({name, sky, most, least}) => el('li', {}, el('b', {textContent: name}), el('span', {textContent: sky}), el('span', {textContent: `${degrees(least)} … ${degrees(most)}`})))),
      el('p', {className: 'mark'}, 'Даныя: ', link('https://open-meteo.com/', 'open-meteo.com')),
    );
  };
  const drawSearch = (query: string) => {
    const encoded = encodeURIComponent(query);
    const frame = el('iframe', {title: `Вікіпедыя: ${query}`, src: `https://be.wikipedia.org/w/index.php?search=${encoded}`, referrerPolicy: 'no-referrer'});
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
    return [el('p', {className: 'mark'}, 'Беларуская Вікіпедыя. У новай укладцы: ', link(`https://www.google.com/search?q=${encoded}`, `шукаць «${query}» у Google`)), frame];
  };
  const draw = () => {
    const now = history[history.length - 1];
    const number = ++visit;
    address.value = addressOf(now);
    back.disabled = history.length < 2;
    status.textContent = '';
    page.scrollTop = 0;
    tab.textContent = now.kind === 'start' ? 'Новая ўкладка' : now.kind === 'weather' ? 'Надвор\'е ў Кракаве' : addressOf(now);
    page.classList.toggle('framed', now.kind === 'search');
    if (now.kind === '21vek' || now.kind === 'garfield') page.replaceChildren(...drawShop(SHOPS[now.kind]));
    else if (now.kind === 'weather') void drawWeather(number);
    else if (now.kind === 'search') page.replaceChildren(...drawSearch(now.query));
    else if (now.kind === 'link') page.replaceChildren(el('h3', {textContent: new URL(now.url).host}), el('p', {textContent: 'Гэты сайт адкрываецца ў сапраўдным браўзеры, у новай укладцы. Гульня пачакае.'}), el('p', {}, link(now.url, 'Адкрыць сайт')));
    else page.replaceChildren(el('h3', {textContent: 'Што паглядзім?'}), el('p', {textContent: 'Напішыце ўверсе адрас або што шукаць, ці адкрыйце закладку.'}));
  };
  const visitPage = (next: Page) => {
    history = [...history.slice(-20), next];
    draw();
  };
  part<HTMLFormElement>('search').addEventListener('submit', (event) => {
    event.preventDefault();
    visitPage(pageFor(address.value));
    address.blur();
    panel.focus();
  });
  back.addEventListener('click', () => {
    if (history.length > 1) history.pop();
    draw();
  });
  for (const mark of panel.querySelectorAll<HTMLButtonElement>('[data-mark]')) mark.addEventListener('click', () => visitPage({kind: mark.dataset.mark as '21vek' | 'garfield' | 'weather'}));
  draw();

  // справаздача
  let report = loadReport(store);
  let catTurn = 0;
  let sinceCat = 0;
  const showReport = () => {
    const count = countWords(report.text);
    if (text.value !== report.text) text.value = report.text;
    words.textContent = `Слоў: ${count}${count < ENOUGH ? ` з ${ENOUGH}` : ''}. Здадзена справаздач: ${report.sent}`;
    send.disabled = count < ENOUGH;
  };
  const write = (next: string) => {
    report = {...report, text: next};
    saveReport(store, report);
    showReport();
  };
  text.addEventListener('input', () => {
    answer.textContent = '';
    write(text.value);
  });
  send.addEventListener('click', () => {
    answer.textContent = answerOf(report.text, report.sent);
    report = {text: '', sent: report.sent + 1};
    saveReport(store, report);
    showReport();
    onSent();
  });
  showReport();

  part('open-chrome').addEventListener('click', () => openApp('chrome'));
  part('open-report').addEventListener('click', () => openApp('report'));
  for (const button of panel.querySelectorAll('[data-hide]')) button.addEventListener('click', () => openApp(null));
  part('close').addEventListener('click', onClose);
  // літары не павінны вадзіць хазяйку; адпусканне клавіш гульня чуе
  panel.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.code === 'Escape') onClose();
  });
  return {
    setOpen: (isOpen: boolean) => {
      if (panel.open === isOpen) return;
      if (!isOpen) return panel.close();
      panel.show();
      openApp(null);
    },
    /** Кот сядзіць на клавіятуры і друкуе ў адкрытую справаздачу. */
    step: (dt: number, isCatTyping: boolean) => {
      if (!panel.open || windows.report.hidden || !isCatTyping) return void (sinceCat = 0);
      sinceCat += dt;
      if (sinceCat < CAT_TYPING) return;
      sinceCat = 0;
      write(typeAsCat(report.text, catTurn++));
    },
  };
};
