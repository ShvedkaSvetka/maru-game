/** Надвор'е ў Кракаве з open-meteo.com: без ключа і рэгістрацыі. */
const URL = 'https://api.open-meteo.com/v1/forecast?latitude=50.06&longitude=19.94&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=Europe%2FWarsaw&forecast_days=4';
const TIMEOUT = 8000;

export type Day = {name: string; sky: string; most: number; least: number};
export type Weather = {now: number; sky: string; wind: number; days: Day[]};

const SKIES: readonly (readonly [number, string])[] = [[0, 'ясна'], [2, 'невялікая воблачнасць'], [3, 'хмарна'], [48, 'туман'], [57, 'імжа'], [67, 'дождж'], [77, 'снег'], [82, 'ліўні'], [86, 'снегапад'], [99, 'навальніца']];
/** Код надвор'я WMO словамі. */
export const skyOf = (code: number) => SKIES.find(([most]) => code <= most)?.[1] ?? 'невядома';
const DAYS = ['нядзеля', 'панядзелак', 'аўторак', 'серада', 'чацвер', 'пятніца', 'субота'];

type Answer = {current: {temperature_2m: number; weather_code: number; wind_speed_10m: number}; daily: {time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]}};
export const readWeather = ({current, daily}: Answer): Weather => ({
  now: Math.round(current.temperature_2m), sky: skyOf(current.weather_code), wind: Math.round(current.wind_speed_10m),
  days: daily.time.map((date, i) => ({name: i ? DAYS[new Date(`${date}T12:00:00Z`).getUTCDay()] : 'сёння', sky: skyOf(daily.weather_code[i]), most: Math.round(daily.temperature_2m_max[i]), least: Math.round(daily.temperature_2m_min[i])})),
});
/** null — няма інтэрнэту або сэрвіс не адказаў. */
export const askWeather = async (): Promise<Weather | null> => {
  try {
    const answer = await fetch(URL, {signal: AbortSignal.timeout(TIMEOUT)});
    return answer.ok ? readWeather((await answer.json()) as Answer) : null;
  } catch {
    return null;
  }
};
export const degrees = (value: number) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}°`;
