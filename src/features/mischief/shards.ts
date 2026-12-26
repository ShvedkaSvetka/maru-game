import {BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {toon} from '../art-style';
import {createBody, shove, stepBody} from './fall';
import type {Body} from './fall';
import {turnWith} from './loose';

/** Як рэч б'ецца: аскепкі, крошкі, кавалкі або клавішы — яны выскокваюць, а сама рэч застаецца. */
export type Breakage = {kind: 'shard' | 'crumb' | 'chunk' | 'key'; color: string | number; count: number; size: number};

/** Крывы завостраны аскепак. */
const createShard = (size: number) => {
  const corners = 4 + Math.floor(Math.random() * 2);
  const start = Math.random() * 6;
  const rim = Array.from({length: corners}, (_, i) => {
    const [angle, reach] = [start + ((i + Math.random() * 0.5) / corners) * Math.PI * 2, size * (0.8 + Math.random() * 0.8)];
    return [Math.cos(angle) * reach, 0, Math.sin(angle) * reach];
  });
  const points = rim.flatMap((corner, i) => [0, size * 0.3, 0, ...rim[(i + 1) % corners], ...corner]);
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
};
const createPiece = ({kind, size}: Breakage) => {
  const part = size * (0.7 + Math.random() * 0.6);
  const geometry = kind === 'shard' ? createShard(size) : kind === 'crumb' ? new BoxGeometry(part, part * 0.6, part * 0.8) : kind === 'key' ? new BoxGeometry(size, size * 0.4, size) : new CylinderGeometry(size, size, size * 1.6, 12);
  // злівацца могуць толькі аднолькава ўладкаваныя сеткі
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  plain.deleteAttribute('uv');
  return plain;
};

/** Аскепкі разлятаюцца, а калі ўлягуцца, зліваюцца ў адну сетку: разбіць можна ўсё, гульня не запаволіцца. */
export const createShards = (obstacles: readonly Obstacle[], area: Rect) => {
  const object = new Group();
  /** Дзе ляжаць аскепкі. */
  let heaps: {at: Point; group: Group}[] = [];
  let bursts: {group: Group; pieces: {body: Body; mesh: Mesh}[]}[] = [];

  const settle = (group: Group, pieces: {mesh: Mesh}[]) => {
    const parts = pieces.map(({mesh}) => {
      mesh.updateMatrix();
      return mesh.geometry.applyMatrix4(mesh.matrix);
    });
    const merged = new Mesh(mergeGeometries(parts), pieces[0].mesh.material);
    merged.receiveShadow = true;
    group.clear();
    group.add(merged);
  };

  return {
    object,
    /** at — дзе рэч стукнулася, push — куды яна ляцела. */
    burst: (breakage: Breakage, at: Point & {y: number}, push: Point) => {
      const group = new Group();
      const material = toon(breakage.color, {side: DoubleSide});
      const pieces = Array.from({length: breakage.count}, (_, i) => {
        const angle = ((i + Math.random()) / breakage.count) * Math.PI * 2;
        const [speed, out] = [0.35 + Math.random() * 0.9, breakage.size * 0.8];
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        const body = createBody({x: at.x + cos * out, y: at.y + 0.01, z: at.z + sin * out}, {radius: breakage.size * 0.6, height: breakage.size * 0.3, kind: 'flat'});
        shove(body, cos * speed + push.x * 0.4, 0.7 + Math.random() * 1.3, sin * speed + push.z * 0.4);
        const mesh = new Mesh(createPiece(breakage), material);
        mesh.rotation.y = Math.random() * 6;
        turnWith(mesh, body, 0);
        group.add(mesh);
        return {body, mesh};
      });
      object.add(group);
      bursts.push({group, pieces});
      heaps.push({at: {x: at.x, z: at.z}, group});
    },
    step: (dt: number) => {
      if (!bursts.length) return;
      bursts = bursts.filter(({group, pieces}) => {
        for (const {body, mesh} of pieces) {
          if (body.isStill) continue;
          stepBody(body, dt, obstacles, area);
          turnWith(mesh, body, dt);
        }
        if (!pieces.every(({body}) => body.isStill)) return true;
        settle(group, pieces);
        return false;
      });
    },
    get heaps(): readonly Point[] {
      return heaps.map(({at}) => at);
    },
    /** Змесці аскепкі паблізу гэтага месца. */
    sweep: (isNear: (at: Point) => boolean) => {
      for (const {at, group} of heaps) if (isNear(at)) group.removeFromParent();
      heaps = heaps.filter(({at}) => !isNear(at));
      bursts = bursts.filter(({group}) => group.parent);
    },
    clear: () => {
      bursts = [];
      heaps = [];
      object.clear();
    },
  };
};
