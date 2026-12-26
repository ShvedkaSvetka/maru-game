export const TAIL = ['tail0', 'tail1', 'tail2', 'tail3', 'tail4'] as const;

export type BoneName =
  | 'hips' | 'chest' | 'head' | (typeof TAIL)[number]
  | `${'front' | 'hind'}${'L' | 'R'}${'Up' | 'Low'}`;

type BoneDef = {at: [number, number, number]; parent?: BoneName};

/** Наколькі лапы даўжэйшыя за разметку: усё вышэй за плечы падымаецца, лапы расцягваюцца. */
const LEG_LIFT = 0.05;
const SHOULDER = 0.18;
export const raise = (y: number) => (y > SHOULDER ? y + LEG_LIFT : (y * (SHOULDER + LEG_LIFT)) / SHOULDER);
export const lower = (y: number) => (y > SHOULDER + LEG_LIFT ? y - LEG_LIFT : (y * SHOULDER) / (SHOULDER + LEG_LIFT));

/** Косткі ў спакойнай позе: y — уверх, z — уперад. Бацькоўская костка заўсёды раней за дзіцячую. */
export const BONES: Record<BoneName, BoneDef> = {
  hips: {at: [0, 0.2, -0.13]},
  chest: {at: [0, 0.205, -0.01], parent: 'hips'},
  head: {at: [0, 0.285, 0.155], parent: 'chest'},
  frontLUp: {at: [-0.055, 0.18, 0.12], parent: 'chest'},
  frontLLow: {at: [-0.055, 0.095, 0.115], parent: 'frontLUp'},
  frontRUp: {at: [0.055, 0.18, 0.12], parent: 'chest'},
  frontRLow: {at: [0.055, 0.095, 0.115], parent: 'frontRUp'},
  hindLUp: {at: [-0.06, 0.18, -0.16], parent: 'hips'},
  hindLLow: {at: [-0.063, 0.1, -0.172], parent: 'hindLUp'},
  hindRUp: {at: [0.06, 0.18, -0.16], parent: 'hips'},
  hindRLow: {at: [0.063, 0.1, -0.172], parent: 'hindRUp'},
  tail0: {at: [0, 0.24, -0.225], parent: 'hips'},
  tail1: {at: [0, 0.24, -0.275], parent: 'tail0'},
  tail2: {at: [0, 0.24, -0.325], parent: 'tail1'},
  tail3: {at: [0, 0.24, -0.375], parent: 'tail2'},
  tail4: {at: [0, 0.24, -0.425], parent: 'tail3'},
};

export type PoseName = 'stand' | 'sit' | 'belly' | 'jump' | 'sleep' | 'eat' | 'squat' | 'perch';
type Pose = {y: number; angles: Partial<Record<BoneName, [number, number, number]>>};

/** Паварот вакол x: дадатны апускае нос і адводзіць лапу назад. */
export const POSES: Record<PoseName, Pose> = {
  stand: {
    y: 0.25,
    angles: {tail0: [0.55, 0, 0], tail1: [0.35, 0, 0], tail2: [0.3, 0, 0], tail3: [0.1, 0, 0], tail4: [-0.35, 0, 0]},
  },
  sit: {
    y: 0.098,
    angles: {
      hips: [-0.72, 0, 0], chest: [-0.12, 0, 0], head: [0.78, 0, 0],
      frontLUp: [0.84, 0, 0], frontRUp: [0.84, 0, 0],
      hindLUp: [-0.75, 0, -0.22], hindLLow: [1.42, 0, 0], hindRUp: [-0.75, 0, 0.22], hindRLow: [1.42, 0, 0],
      tail0: [0.55, 0.5, 0], tail1: [0.1, 0.55, 0], tail2: [0, 0.55, 0], tail3: [0, 0.5, 0], tail4: [0, 0.4, 0],
    },
  },
  jump: {
    y: 0.25,
    angles: {
      hips: [-0.1, 0, 0], frontLUp: [-0.95, 0, 0], frontRUp: [-0.8, 0, 0], frontLLow: [0.2, 0, 0], frontRLow: [0.2, 0, 0],
      hindLUp: [0.75, 0, 0], hindRUp: [0.9, 0, 0], tail0: [-0.1, 0, 0], tail1: [-0.1, 0, 0],
    },
  },
  // морда ў місцы, пярэднія лапы крыху сагнутыя
  eat: {
    y: 0.222,
    angles: {
      hips: [0.26, 0, 0], chest: [0.3, 0, 0], head: [0.62, 0, 0],
      frontLUp: [-0.98, 0, 0], frontLLow: [0.86, 0, 0], frontRUp: [-0.98, 0, 0], frontRLow: [0.86, 0, 0],
      hindLUp: [-0.5, 0, 0], hindLLow: [0.5, 0, 0], hindRUp: [-0.5, 0, 0], hindRLow: [0.5, 0, 0],
      tail0: [-0.35, 0, 0], tail1: [-0.3, 0.1, 0], tail2: [-0.1, 0.1, 0], tail3: [0.2, 0.1, 0], tail4: [0.3, 0, 0],
    },
  },
  // на краі ўнітаза: лапы сабраныя разам, морда да вады
  perch: {
    y: 0.1,
    angles: {
      hips: [-0.8, 0, 0], chest: [0.02, 0, 0], head: [0.8, 0, 0],
      frontLUp: [1.12, 0, 0], frontRUp: [1.12, 0, 0],
      hindLUp: [-0.68, 0, -0.2], hindLLow: [1.42, 0, 0], hindRUp: [-0.68, 0, 0.2], hindRLow: [1.42, 0, 0],
      tail0: [0.2, 0.3, 0], tail1: [-0.1, 0.3, 0], tail2: [-0.3, 0.2, 0], tail3: [-0.4, 0.2, 0], tail4: [-0.4, 0, 0],
    },
  },
  // у латку: прысеў, хвост угору
  squat: {
    y: 0.15,
    angles: {
      hips: [-0.42, 0, 0], chest: [0.05, 0, 0], head: [0.34, 0, 0],
      frontLUp: [0.37, 0, 0], frontRUp: [0.37, 0, 0],
      hindLUp: [-0.7, 0, -0.16], hindLLow: [1.12, 0, 0], hindRUp: [-0.7, 0, 0.16], hindRLow: [1.12, 0, 0],
      tail0: [-0.5, 0, 0], tail1: [-0.3, 0, 0], tail2: [-0.25, 0, 0], tail3: [-0.2, 0, 0], tail4: [0.5, 0, 0],
    },
  },
  // клубочак: пярэднія лапы пад падбароддзем, хвост вакол бока
  sleep: {
    y: 0.092,
    angles: {
      hips: [0.02, 0.25, 0], chest: [0.26, 0.75, 0], head: [0.5, 0.55, 0.3],
      frontLUp: [-1.35, 0, 0.1], frontLLow: [-0.1, 0, 0], frontRUp: [-1.2, -0.2, 0], frontRLow: [1.9, 0, 0],
      hindLUp: [-1.25, 0, -0.35], hindLLow: [0.5, 0, 0], hindRUp: [-1.25, 0, 0.35], hindRLow: [0.5, 0, 0],
      tail0: [-0.5, -0.45, 0], tail1: [0.1, -0.6, 0], tail2: [0.1, -0.65, 0], tail3: [0, -0.6, 0], tail4: [0, -0.5, 0],
    },
  },
  belly: {
    y: 0.105,
    angles: {
      hips: [0, 0, Math.PI], chest: [0.3, 0.12, 0], head: [0.8, 0.25, 0.3],
      frontLUp: [-0.5, 0, 0.3], frontLLow: [1.9, 0, 0], frontRUp: [-0.3, 0, -0.3], frontRLow: [1.7, 0, 0],
      hindLUp: [0.75, 0, -0.45], hindLLow: [0.3, 0, 0], hindRUp: [0.95, 0, 0.45], hindRLow: [0.2, 0, 0],
      tail0: [-0.25, 0.25, 0], tail1: [-0.1, 0.25, 0], tail2: [0, 0.3, 0], tail3: [0, 0.3, 0], tail4: [0, 0.2, 0],
    },
  },
};
