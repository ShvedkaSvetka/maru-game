export type Controls = {up: string; down: string; left: string; right: string; /** Правая лапа, а калі побач нічога няма — сесці. */ act: string; /** Левая лапа. */ paw: string; /** Зубы: узяць хустку, пажаваць лямпачку. */ mouth: string; jump: string};

/** Адзін набор на гульца, каго б ён ні вёў. Коды клавіш, а не літары: працуюць і ў беларускай, і ў англійскай раскладцы. */
export const KEYS: Controls = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', act: 'Enter', paw: 'Slash', mouth: 'KeyL', jump: 'ShiftRight'};

export const readDirection = (pressed: ReadonlySet<string>, keys = KEYS) => {
  const x = Number(pressed.has(keys.right)) - Number(pressed.has(keys.left));
  const z = Number(pressed.has(keys.down)) - Number(pressed.has(keys.up));
  const length = Math.hypot(x, z) || 1;
  return {x: x / length, z: z / length};
};

export const listenKeys = (onPress: (code: string) => void) => {
  const pressed = new Set<string>();
  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code.startsWith('Arrow') || event.code === 'Enter' || event.code === 'Slash' || event.code === 'Space') event.preventDefault();
    if (!event.repeat) onPress(event.code);
    pressed.add(event.code);
  });
  addEventListener('keyup', (event) => pressed.delete(event.code));
  addEventListener('blur', () => pressed.clear());
  return pressed;
};
