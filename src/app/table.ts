import type {CatName} from '../features/art-style';
import type {ContestView} from '../features/contest';
import type {createBoard} from '../features/dreams';
import type {createHud} from '../features/mischief';

type Hud = ReturnType<typeof createHud>;
/** Усё, што напісана на экране і мяняецца рэдка: гэтым жа карыстаецца старонка сябра. */
export type Table = {
  mischief: Parameters<Hud['showMood']>[0]; busy: string;
  festive: Parameters<Hud['showFestive']>[0];
  fun: Parameters<Hud['showFun']>[0]; news: string;
  status: Record<CatName, string>;
  contest: ContestView; /** За каго гуляе праграма. */ isAuto: Record<CatName, boolean>;
  dream: Parameters<ReturnType<typeof createBoard>['show']>[0]; haze: number; night: number;
  /** Надпіс на кнопцы сну, пусты — кнопкі няма. */
  sleep: string;
};
