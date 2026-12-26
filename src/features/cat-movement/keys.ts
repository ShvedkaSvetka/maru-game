type Control = 'up' | 'down' | 'left' | 'right' | 'jump' | 'leftPaw' | 'rightPaw' | /** Зубы: узяць хустку, пажаваць лямпачку. */ 'mouth' | /** Сесці, легчы, устаць. */ 'sit';
export type Controls = Record<Control, readonly string[]>;

/**
 * Адзін набор на гульца, каго б ён ні вёў: спачатку асноўная клавіша, потым запасная.
 * Коды клавіш, а не літары: працуюць і ў беларускай, і ў англійскай раскладцы.
 */
export const KEYS: Controls = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space', 'ShiftRight'],
  leftPaw: ['KeyQ', 'Slash'],
  rightPaw: ['KeyE', 'Enter'],
  mouth: ['KeyF', 'KeyL'],
  sit: ['KeyX'],
};

export const readDirection = (pressed: ReadonlySet<string>, keys = KEYS) => {
  const isHeld = (control: Control) => Number(keys[control].some((code) => pressed.has(code)));
  const x = isHeld('right') - isHeld('left');
  const z = isHeld('down') - isHeld('up');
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
