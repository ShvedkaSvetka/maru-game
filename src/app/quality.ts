/** Выразнасць малюнка ад лепшай да самай хуткай: пікселяў на піксель старонкі. */
export const RATIOS = [1.6, 1.3, 1.1, 0.9] as const;
const MIN_FPS = 52;
const WINDOW = 1.5;

/** Калі кадраў мала, малюе менш пікселяў. Назад не вяртаецца, каб карцінка не міргала. */
export const createQuality = (screenRatio: number, apply: (ratio: number) => void) => {
  let step = 0;
  let time = 0;
  let frames = 0;
  const restart = () => ([time, frames] = [0, 0]);
  const use = (next: number) => {
    step = next;
    restart();
    apply(Math.min(screenRatio, RATIOS[step]));
  };
  use(0);
  return {
    /** Пасля змены акна ці вяртання на ўкладку пачынаем з лепшай выразнасці. */
    reset: () => use(0),
    tick: (dt: number) => {
      // адзінкавая доўгая паўза (загрузка, іншая ўкладка) нічога не кажа пра хуткасць
      if (dt > 0.09) return restart();
      time += dt;
      frames += 1;
      if (time < WINDOW) return;
      if (frames / time < MIN_FPS && step < RATIOS.length - 1) use(step + 1);
      else restart();
    },
  };
};
