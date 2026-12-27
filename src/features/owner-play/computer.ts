import type {Cargo} from '../curiosities';
import {addressOf, frameOf, isOutside, pageFor, realOf, SITES} from './address';
import type {Page} from './address';
import {el, link, playerFrame} from './dom';
import type {Store} from './notes';
import {answerOf, countWords, ENOUGH, loadReport, saveReport, typeAsCat} from './report';
import {askWeather, degrees} from './weather';

/** cargo — што прывязе кур'ер. Без яго тавар ужо разабралі. */
type Goods = {name: string; picture: string; cargo?: Cargo};
/** Што з гэтых крам кур'ер прывозіць у гульню. */
const SHOPS: Record<keyof typeof SITES, readonly Goods[]> = {
  '21vek': [
    {name: 'Набор цацак для катоў', picture: '🧶', cargo: 'toys'}, {name: 'Пыласос ад поўсці', picture: '🧹'},
    {name: 'Чайнік, які кот не скіне', picture: '🫖'}, {name: 'Клавіятура з замком', picture: '⌨️'},
  ],
  garfield: [
    {name: 'Корм, вялікая пачка', picture: '🐟', cargo: 'food'}, {name: 'Каціная мята', picture: '🌿', cargo: 'mint'},
    {name: 'Мышкі і мячыкі', picture: '🐭', cargo: 'toys'}, {name: 'Кіпцюрадралка', picture: '🪵'},
  ],
};
/** Як часта кот на клавіятуры нешта набірае, секунды. */
const CAT_TYPING = 1.6;

type World = {store: Store; /** Замова ў краме. */ onOrder: (cargo: Cargo) => void; /** Справаздача здадзеная. */ onSent: () => void; /** Хазяйка ўстае з-за кампутара. */ onClose: () => void};

/** Экран кампутара: працоўны стол, Chrome і справаздача. */
export const createComputer = ({store, onOrder, onSent, onClose}: World) => {
  const panel = document.querySelector<HTMLDialogElement>('#computer')!;
  const part = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-${name}]`)!;
  const windows = {chrome: part('chrome'), report: part('report')};
  const [address, page, back, tab] = [part<HTMLInputElement>('address'), part('page'), part<HTMLButtonElement>('back'), part('tab')];
  const out = part<HTMLAnchorElement>('out');
  const [text, words, answer, send] = [part<HTMLTextAreaElement>('text'), part('words'), part('answer'), part<HTMLButtonElement>('send')];
  type App = keyof typeof windows;

  const openApp = (app: App | null) => {
    for (const [name, element] of Object.entries(windows)) element.hidden = name !== app;
    part('desktop').hidden = app !== null;
    if (app === 'chrome') {
      if (!page.hasChildNodes()) draw();
      address.focus();
    }    else if (app === 'report') text.focus();
    else part<HTMLButtonElement>('open-chrome').focus();
  };

  // Chrome
  let history: Page[] = [{kind: 'start'}];
  /** Нумар старонкі: адказ пра надвор'е, які спазніўся, не перапісвае іншую. */
  let visit = 0;
  /** Гулец перайшоў па спасылцы ўнутры сапраўднай старонкі. */
  let isAstray = false;
  const drawShop = (shop: keyof typeof SITES) => [
    el('p', {}, 'Сапраўдны сайт адкрываецца ў новай укладцы: ', link(SITES[shop], new URL(SITES[shop]).host)),
    el('h3', {textContent: 'Замова ў гульні'}), el('p', {textContent: 'Гэта прывязе кур\'ер да катоў. Грошы не бяруцца.'}),
    el('ul', {className: 'goods'}, ...SHOPS[shop].map(({name, picture, cargo}) => {
      const button = el('button', {type: 'button', textContent: cargo ? 'Замовіць' : 'Разабралі', disabled: !cargo});
      if (cargo) button.addEventListener('click', () => {
        onOrder(cargo);
        for (const other of page.querySelectorAll<HTMLButtonElement>('.goods button:not(:disabled)')) other.disabled = true;
        button.textContent = 'Замоўлена!';
        status.textContent = 'Кур\'ер ужо едзе: хутка пазвоніць у дзверы.';
      });
      return el('li', {}, el('span', {className: 'picture', textContent: picture, ariaHidden: 'true'}), el('b', {textContent: name}), button);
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
  /** Сапраўдная старонка з інтэрнэту ў акне Chrome. */
  const drawFrame = (now: Page, src: string) => {
    if (now.kind === 'video') return [playerFrame(src, 'Відэа на YouTube')];
    const frame = el('iframe', {title: tab.textContent, src, referrerPolicy: 'no-referrer'});
    // гульню старонка не чапае, а новыя ўкладкі адкрывае звычайныя
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
    const hint = el('p', {className: 'mark', hidden: now.kind !== 'link', textContent: `Старонка пустая? Значыць, сайт не дазваляе паказваць сябе ў гульні. ${now.kind === 'link' ? 'Націсніце' : 'Вярніцеся стрэлкай і націсніце'} «У новай укладцы».`});
    let isLoaded = false;
    frame.addEventListener('load', () => {
      if (isLoaded && document.activeElement === frame) {
        isAstray = true;
        hint.hidden = false;
      }
      isLoaded = true;
    });
    return [hint, frame];
  };
  const draw = () => {
    const now = history[history.length - 1];
    const number = ++visit;
    const [src, real] = [frameOf(now), realOf(now)];
    isAstray = false;
    address.value = addressOf(now);
    status.textContent = '';
    page.scrollTop = 0;
    tab.textContent = now.kind === 'start' ? 'Google' : now.kind === 'weather' ? 'Надвор\'е ў Кракаве' : now.kind === 'search' ? `${now.query} — Google` : now.kind === 'video' ? 'YouTube' : addressOf(now);
    out.hidden = real === null;
    if (real) out.href = real;
    page.classList.toggle('framed', src !== null);
    if (now.kind === 'weather') void drawWeather(number);
    else if (now.kind === '21vek' || now.kind === 'garfield') page.replaceChildren(...drawShop(now.kind));
    else if (src) page.replaceChildren(...drawFrame(now, src));
    else if (real) page.replaceChildren(el('h3', {textContent: new URL(real).host}), el('p', {textContent: 'Гэты сайт не дазваляе паказваць сябе ў гульні, таму ён адкрываецца ў новай укладцы.'}), el('p', {}, link(real, 'Адкрыць сайт')));
  };
  const visitPage = (next: Page) => {
    const real = realOf(next);
    if (real && isOutside(next)) window.open(real, '_blank', 'noopener');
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
    // спачатку назад да старонкі, з якой пайшлі па спасылках
    if (!isAstray && history.length > 1) history.pop();
    draw();
  });
  for (const mark of panel.querySelectorAll<HTMLButtonElement>('[data-mark]')) mark.addEventListener('click', () => visitPage({kind: mark.dataset.mark as '21vek' | 'garfield' | 'weather' | 'start'}));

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
      if (!isOpen) {
        // адышла ад кампутара: старонка змаўкае
        page.replaceChildren();
        return panel.close();
      }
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
