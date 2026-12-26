import {cloth} from './parts';
import {createScarfPattern} from './textures';

/** Матэрыял хусткі; сама тканіна рухаецца ў `mischief/scarf.ts`. */
export const createScarfMaterial = () => cloth('#ffffff', {map: createScarfPattern()});
