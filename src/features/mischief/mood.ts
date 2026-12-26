/** smash — рэч яшчэ і разбілася, lights — перажаваная гірлянда, carpet — кот сеў на хустку на ўвільгатняльніку, paper — раскручаная туалетная папера, bath — купанне ў мыйцы, flood — вада пералілася на падлогу, gift — раскрыты падарунак, decor — сарванае ўпрыгожванне, confetti — хлопушка, dish — з'едзенае са святочнага стала, sweet — цукерка з календара, keyboard — кот улёгся на клавіятуру, калі хазяйка працуе, door — адчынены балкон. */
export type Trick = 'toy' | 'thing' | 'wake' | 'smash' | 'lights' | 'carpet' | 'paper' | 'bath' | 'flood' | 'keyboard' | 'gift' | 'decor' | 'confetti' | 'dish' | 'sweet' | /** Рэч, якую хазяйка ўжо падымала. */ 'again' | /** Зрабіў свае справы на падлозе. */ 'floor' | 'door';
/** Наколькі шкода дадае недавольства хазяйцы. На ката, які проста прыйшоў на клавіятуру, яна не злуецца. */
const WEIGHT: Record<Trick, number> = {toy: 5, thing: 7, wake: 2, smash: 3, lights: 12, carpet: 4, paper: 5, bath: 7, flood: 10, keyboard: 0, gift: 6, decor: 4, confetti: 5, dish: 4, sweet: 1, again: 7, floor: 9, door: 12};
/** Пасля шкоды хазяйка памятае пра яе PATIENCE секунд, потым павольна супакойваецца. */
const PATIENCE = 8;
const CALMING = 0.6;
/** Пакуль яна гладзіць ката, супакойваецца адразу і хутка. */
const SOOTHING = 3;
const IRRITATION = 5;
const IRRITATED = 62;

/** Пакуль яе няма, шкоды збіраюцца ў mess: пра іх яна даведаецца, калі вернецца. */
export type Mood = {isAway: boolean; mess: number; anger: number; quiet: number; done: Record<Trick, number>};
export const createMood = (): Mood => ({isAway: false, mess: 0, anger: 0, quiet: 0, done: {toy: 0, thing: 0, wake: 0, smash: 0, lights: 0, carpet: 0, paper: 0, bath: 0, flood: 0, keyboard: 0, gift: 0, decor: 0, confetti: 0, dish: 0, sweet: 0, again: 0, floor: 0, door: 0}});
export const annoy = ({isAway, mess, anger, quiet, done}: Mood, trick: Trick): Mood => ({isAway, mess: isAway ? mess + WEIGHT[trick] : mess, anger: isAway ? anger : Math.min(100, anger + WEIGHT[trick]), quiet: WEIGHT[trick] ? 0 : quiet, done: {...done, [trick]: done[trick] + 1}});
export const calm = (mood: Mood, dt: number): Mood => {
  const quiet = mood.quiet + dt;
  return {...mood, quiet, anger: quiet > PATIENCE ? Math.max(0, mood.anger - CALMING * dt) : mood.anger};
};
export const soothe = (mood: Mood, dt: number): Mood => ({...mood, anger: Math.max(0, mood.anger - SOOTHING * dt)});
/** Нешта злуе яе раўнамерна, пакуль не скончыцца: кот плёхаецца, вада на падлозе. */
export const irritate = (mood: Mood, dt: number): Mood => (mood.isAway ? {...mood, mess: mood.mess + IRRITATION * dt * 0.3} : {...mood, quiet: 0, anger: Math.max(mood.anger, Math.min(IRRITATED, mood.anger + IRRITATION * dt))});
export const nameMood = ({anger}: Mood) => (anger < 5 ? 'спакойная' : anger < 30 ? 'прыслухоўваецца' : anger < 60 ? 'незадаволеная' : anger < 90 ? 'злуецца' : 'у лютасці');
/** Вялікі беспарадак яна заўважае з парога. */
export const NOTICED_MESS = 15;
const SHOCK = {share: 0.6, most: 75};
export const leave = (mood: Mood): Mood => ({...mood, isAway: true, mess: 0});
/** Вярнулася: злуецца на ўсё адразу, але слабей, чым калі б бачыла кожную шкоду. */
export const comeHome = (mood: Mood): Mood => ({...mood, isAway: false, quiet: 0, anger: Math.max(mood.anger, Math.min(SHOCK.most, mood.anger + (mood.mess < NOTICED_MESS ? 0 : mood.mess * SHOCK.share)))});
