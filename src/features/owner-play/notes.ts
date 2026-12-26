import {CanvasTexture, Group, Mesh, PlaneGeometry, SRGBColorSpace} from 'three';
import {box} from '../apartment';
import {toon} from '../art-style';

export type Store = Pick<Storage, 'getItem' | 'setItem'>;
const KEY = 'notes';
/** Больш на дошку не змяшчаецца. */
export const LIMITS = {count: 12, length: 160} as const;
const FIRST: readonly string[] = ['Купіць корм Марусі і Цімку', 'Здаць справаздачу да Новага года!', 'Пароль ад Wi-Fi: мяў-мяў-мяў', 'Хто з\'еў каўбасу?'];
export const COLORS = ['#ffe28a', '#ffc4d1', '#bfe4ff', '#cdeeb0'] as const;

/** Захаваныя нататкі; калі іх няма або яны пашкоджаныя — пачатковыя. */
export const loadNotes = (store: Store): string[] => {
  try {
    const saved: unknown = JSON.parse(store.getItem(KEY) ?? '');
    if (Array.isArray(saved)) return saved.filter((note): note is string => typeof note === 'string').map((note) => note.slice(0, LIMITS.length)).slice(0, LIMITS.count);
  } catch {
    // яшчэ нічога не захавана
  }
  return [...FIRST];
};
export const addNote = (notes: readonly string[], text: string): string[] => {
  const note = text.trim().slice(0, LIMITS.length);
  return note && notes.length < LIMITS.count ? [...notes, note] : [...notes];
};

const [WIDTH, HEIGHT] = [300, 420];
/** Коркавая дошка на сцяне злева ад манітора: на ёй відаць тыя самыя нататкі. */
export const createBoard = () => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const g = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const object = new Group();
  const face = new Mesh(new PlaneGeometry(0.3, 0.42), toon('#ffffff', {map: texture}));
  face.position.z = 0.0125;
  object.add(box([0.32, 0.44, 0.02], [0, -0.22, 0], '#8d6a4c', 0.006), face);
  object.position.set(-2.834, 1.18, 1.215);
  object.rotation.y = -Math.PI / 2;
  return {
    object,
    show: (notes: readonly string[]) => {
      g.fillStyle = '#c99a66';
      g.fillRect(0, 0, WIDTH, HEIGHT);
      notes.forEach((note, i) => {
        const [x, y] = [12 + (i % 3) * 96, 14 + Math.floor(i / 3) * 102];
        g.save();
        g.translate(x + 42, y + 44);
        g.rotate((((i * 37) % 7) - 3) * 0.022);
        g.fillStyle = COLORS[i % COLORS.length];
        g.fillRect(-42, -44, 84, 88);
        g.fillStyle = '#c04450';
        g.beginPath();
        g.arc(0, -38, 5, 0, 7);
        g.fill();
        g.fillStyle = '#35284a';
        g.font = '600 12px sans-serif';
        // пераносім па словах, лішняе не паказваем
        let [line, row] = ['', 0];
        for (const word of `${note} `.split(/\s+/)) {
          const longer = line ? `${line} ${word}` : word;
          if (word && g.measureText(longer).width < 76) {
            line = longer;
            continue;
          }
          if (row < 5) g.fillText(line, -38, -18 + row * 14, 78);
          [line, row] = [word, row + 1];
        }
        g.restore();
      });
      texture.needsUpdate = true;
    },
  };
};

/** Акно з нататкамі: прачытаць, дадаць, зняць. onClose — хазяйка адыходзіць ад дошкі. */
export const createNotes = ({store, onClose}: {store: Store; onClose: () => void}) => {
  const panel = document.querySelector<HTMLDialogElement>('#notes')!;
  const list = panel.querySelector<HTMLUListElement>('ul')!;
  const form = panel.querySelector('form')!;
  const field = panel.querySelector('textarea')!;
  const status = panel.querySelector<HTMLElement>('[data-note]')!;
  const board = createBoard();
  let notes = loadNotes(store);
  field.maxLength = LIMITS.length;
  const show = () => {
    board.show(notes);
    list.replaceChildren(...notes.map((note, i) => {
      const item = document.createElement('li');
      item.style.background = COLORS[i % COLORS.length];
      const text = document.createElement('span');
      text.textContent = note;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Зняць';
      remove.setAttribute('aria-label', `Зняць нататку: ${note}`);
      remove.addEventListener('click', () => {
        save(notes.filter((_, k) => k !== i));
        field.focus();
      });
      item.append(text, remove);
      return item;
    }));
    const isFull = notes.length >= LIMITS.count;
    status.textContent = isFull ? 'Дошка поўная: спачатку зніміце нешта' : notes.length ? '' : 'Пакуль пуста';
    form.querySelector('button')!.disabled = isFull;
  };
  const save = (next: string[]) => {
    notes = next;
    try {
      store.setItem(KEY, JSON.stringify(notes));
    } catch {
      // сховішча поўнае або забароненае: нататкі застануцца да перазагрузкі
    }
    show();
  };
  const add = () => {
    save(addNote(notes, field.value));
    field.value = '';
    field.focus();
  };
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    add();
  });
  panel.querySelector('[data-close]')!.addEventListener('click', onClose);
  // літары не павінны вадзіць хазяйку; адпусканне клавіш гульня чуе
  panel.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.code === 'Escape') onClose();
    if (event.code === 'Enter' && event.target === field && !event.shiftKey) {
      event.preventDefault();
      if (!form.querySelector('button')!.disabled) add();
    }
  });
  show();
  return {
    object: board.object,
    setOpen: (isOpen: boolean) => {
      if (panel.open === isOpen) return;
      if (!isOpen) return panel.close();
      panel.show();
      field.focus();
    },
  };
};
