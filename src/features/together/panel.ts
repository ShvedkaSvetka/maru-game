import type {CatName} from '../art-style';
import {pageFor, toLink} from './code';
import type {createParty} from './party';

const NAME: Record<CatName, string> = {marusia: 'Марусю', timka: 'Цімку'};

/** Поле з кодам і кнопка «Скапіяваць». */
export const showCode = (field: HTMLTextAreaElement, button: HTMLButtonElement, text: string) => {
  field.value = text;
  button.onclick = async () => {
    field.select();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // без https браўзер дае капіяваць толькі так
      document.execCommand('copy');
    }
    button.textContent = 'Скапіявана';
    setTimeout(() => (button.textContent = 'Скапіяваць'), 1600);
  };
};

/** Акенца «Гуляць удваіх»: спасылка і код-адказ. current — кім гуляюць зараз. */
export const createPanel = (party: ReturnType<typeof createParty>, current: () => CatName) => {
  const panel = document.querySelector<HTMLDialogElement>('#together')!;
  const part = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-${name}]`)!;
  const [share, play] = [part('share'), part('play')];
  const [link, reply] = [part<HTMLTextAreaElement>('link'), part<HTMLTextAreaElement>('reply')];
  const note = part('note');
  const open = document.querySelector<HTMLButtonElement>('#duet')!;
  const show = () => {
    share.hidden = party.isOpen;
    play.hidden = !party.isOpen;
    if (party.isOpen) part('who').textContent = `Вы гуляеце за ${NAME[party.mine!]}, сябар — за ${NAME[party.guest!]}.`;
    open.textContent = party.isOpen ? 'Гуляеце ўдваіх' : 'Гуляць удваіх';
  };
  const invite = async () => {
    reply.value = '';
    link.value = '';
    note.textContent = 'Раблю спасылку…';
    const code = await party.invite(current()).catch(() => '');
    if (code === null) return;
    if (!code) {
      note.textContent = 'Браўзер не дазволіў злучэнне. Паспрабуйце іншы браўзер.';
      return;
    }
    showCode(link, part<HTMLButtonElement>('copy'), toLink(pageFor(location.href), code));
    note.textContent = 'Не зачыняйце гэту старонку, пакуль сябар далучаецца.';
  };
  let waiting = 0;
  reply.addEventListener('input', async () => {
    clearTimeout(waiting);
    if (!reply.value.trim()) return;
    if (!(await party.accept(reply.value))) {
      if (!party.isOpen) note.textContent = 'Гэты код не падыходзіць. Патрэбны код-адказ сябра на апошнюю спасылку.';
      return;
    }
    note.textContent = 'Злучаю…';
    waiting = window.setTimeout(() => {
      if (party.isOpen) return;
      note.textContent = 'Не ўдалося злучыцца: сетка не пускае прамое злучэнне. Так часта бывае з мабільным інтэрнэтам. Паспрабуйце абодва праз хатні Wi-Fi і зрабіце новую спасылку.';
    }, 20000);
  });
  part('renew').addEventListener('click', () => void invite());
  part('swap').addEventListener('click', () => party.swap());
  part('leave').addEventListener('click', () => party.leave());
  part('close').addEventListener('click', () => panel.close());
  // літары ў полі не павінны бегаць катом
  for (const kind of ['keydown', 'keyup'] as const) panel.addEventListener(kind, (event) => event.stopPropagation());
  open.addEventListener('click', () => {
    open.blur();
    show();
    if (panel.open) return panel.close();
    panel.show();
    // старая спасылка яшчэ дзейнічае, новую не робім
    if (!party.isOpen && !link.value) void invite();
  });
  let wasOpen = false;
  return {
    /** Злучэнне з'явілася, знікла ці каты памяняліся. */
    refresh: () => {
      if (party.isOpen && !wasOpen) panel.close();
      // спасылка працуе адзін раз
      if (party.isOpen) link.value = '';
      wasOpen = party.isOpen;
      show();
    },
  };
};
