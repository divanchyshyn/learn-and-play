import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { ferry } from '../../driving/afloat';
import { finish } from '../solid';
import { distantBoat } from './fishingBoat';

/** Metres between a pane and what is behind it, for it not to flicker when it is seen from across the fjord. */
const CLEAR = 0.1;

/** What a look from `from` meets, with the colour of each. */
function meets(geometry: BufferGeometry, from: Vector3, way: Vector3): { far: number; colour: string }[] {
  const colours = geometry.getAttribute('color');
  return new Raycaster(from, way).intersectObject(new Mesh(geometry, new MeshBasicMaterial()))
    .map(({ distance, face }) => ({ far: distance, colour: new Color().fromBufferAttribute(colours, face!.a).getHexString() }));
}

it('has the windows of the ferry well out from the walls', () => {
  const { solid, panes } = ferry();
  const at = panes.getAttribute('position');
  for (let i = 0; i < at.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, i + k)) as [Vector3, Vector3, Vector3];
    const out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const middle = a.clone().add(b).add(c).divideScalar(3);
    const [wall] = meets(solid, middle.clone().addScaledVector(out, 0.1), out.clone().negate());
    expect(wall!.far - 0.1).toBeGreaterThan(CLEAR);
  }
});

it.each([[0.13, 2], [0.17, 2]])('has the windows of a distant fishing boat well out from the walls, with corners %f m apart', (grid, scale) => {
  const boat = distantBoat(grid).scale(scale, scale, scale);
  const glass = new Color(finish.glass.colour).getHexString();
  for (const side of [1, -1]) {
    for (const x of [0.3, 0.42, 0.55, 0.75, 0.86, 0.95, 1.2, 1.3]) for (const y of [1.38, 1.54, 1.7]) {
      const met = meets(boat, new Vector3(x, y, side * 0.8).multiplyScalar(scale), new Vector3(0, 0, -side));
      expect(met[0]!.colour, `${x} ${y}`).toBe(glass);
      const wall = met.find(({ colour }) => colour !== glass)!;
      expect(wall.far - met[0]!.far, `${x} ${y}`).toBeGreaterThan(CLEAR);
    }
  }
});
