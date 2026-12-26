import type {PerspectiveCamera, Scene} from 'three';
import type {Event, Wishes} from './types';

/** Адзін сон: свая сцэна, свая камера і свая гульня. */
export type Dream = {
  scene: Scene; camera: PerspectiveCamera;
  start: () => void; stop: () => void;
  readonly caught: number;
  /** Колькі разоў напужалі цмока. */
  readonly scares?: number;
  /** Адзін крок гульні; вяртае, што здарылася. */
  step: (wishes: Wishes, dt: number) => readonly Event[];
  /** Кожны кадр: позы, дэкарацыі, камера. */
  update: (dt: number) => void;
};
