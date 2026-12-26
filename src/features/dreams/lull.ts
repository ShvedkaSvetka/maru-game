/** Абодва спяць — праз столькі секунд пачынаецца сон. Каго паклікалі, той чакае другога ката не даўжэй за friend, а ўсяго сну чакаюць не даўжэй за most. */
export const LULL = {doze: 2, friend: 5, most: 14} as const;

/** Калі пачынаць сон. Другі кот можа затрымацца, але сон усё роўна прысніцца. */
export const createLull = () => {
  /** Колькі секунд каты ідуць спаць. null — не клікалі. */
  let called: number | null = null;
  let both = 0;
  let alone = 0;
  const reset = () => {
    called = null;
    both = alone = 0;
  };
  return {
    get isCalled() {
      return called !== null;
    },
    /** Паўторны кліч чакання не падаўжае. */
    call: () => {
      called ??= 0;
    },
    reset,
    /** asleep — колькі катоў спіць, isMoving — гулец вядзе ката. true — пара сніць. */
    step: (dt: number, asleep: number, isMoving: boolean): boolean => {
      // паклікалі спаць, але зноў пабеглі гуляць
      if (isMoving) called = null;
      if (called !== null) called += dt;
      both = asleep === 2 ? both + dt : 0;
      alone = asleep > 0 && called !== null ? alone + dt : 0;
      return both > LULL.doze || alone > LULL.friend || (called ?? 0) > LULL.most;
    },
  };
};
