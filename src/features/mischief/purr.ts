/** Удых карацейшы і цішэйшы, выдых даўжэйшы, паміж імі кароткая паўза, секунды. */
const BREATHS = [{length: 1.15, rate: 26, level: 0.7}, {length: 1.45, rate: 23.5, level: 1}] as const;
const PAUSE = 0.09;
/** Наколькі гук сціхае паміж дрыжаннямі: 1 — да цішыні, і тады кот гучыць як верталёт. */
const DEPTH = 0.55;
/** Мяккі прыглушаны шум: без нізкага гулу і без шыпення, герц. */
const TONE = {low: 110, high: 520} as const;
export const PURR_LENGTH = BREATHS.reduce((sum, {length}) => sum + length + PAUSE, 0);

/** Адзін удых і выдых ката, што мурлыча: іх можна паўтараць па крузе без шчаўчкоў. */
export const createPurrSamples = (rate: number, random: () => number = Math.random) => {
  const samples = new Float32Array(Math.ceil(PURR_LENGTH * rate));
  const smooth = (frequency: number) => 1 - Math.exp((-2 * Math.PI * frequency) / rate);
  const [high, low] = [smooth(TONE.high), smooth(TONE.low)];
  let [first, second, base] = [0, 0, 0];
  let start = 0;
  for (const breath of BREATHS) {
    let beat = 0;
    let drift = 0;
    for (let i = 0; i < breath.length * rate; i++) {
      // жывы кот дрыжыць няроўна
      drift += (random() - 0.5) * 0.02 - drift * 0.0005;
      beat += (breath.rate * (1 + drift * 0.12)) / rate;
      first += (random() * 2 - 1 - first) * high;
      second += (first - second) * high;
      base += (second - base) * low;
      const throb = 1 - DEPTH * (0.5 + 0.5 * Math.cos(beat * Math.PI * 2));
      const swell = Math.sin((i / (breath.length * rate)) * Math.PI) ** 0.8;
      samples[Math.floor(start * rate) + i] = (second - base) * throb * swell * breath.level;
    }
    start += breath.length + PAUSE;
  }
  // роўная гучнасць на любой частаце
  const peak = samples.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  return samples.map((x) => x / peak);
};
