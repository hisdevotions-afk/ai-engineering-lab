/** Centelha de voxels em CSS 3D: o ponto de contato entre o que você sabe e o que quer entender. */
type V = [number, number, number];

const AXES: V[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [1, 1, 0],
  [-1, -1, 0],
  [1, -1, 0],
  [-1, 1, 0],
];
// ponytail: posições fixas; 25 cubos × 6 faces cabem folgado no DOM
const CUBES: V[] = [[0, 0, 0]];
for (const [x, y, z] of AXES) {
  const len = x && y ? 2 : 3;
  for (let i = 1; i <= len; i++) CUBES.push([x * i, y * i, z * i]);
}
const FACES = ['front', 'back', 'right', 'left', 'top', 'bottom'] as const;

export function VoxelSpark() {
  return (
    <div className="voxel-stage" aria-hidden>
      <div className="voxel-glow" />
      <div className="voxel-spin">
        {CUBES.map(([x, y, z], i) => (
          <div
            key={i}
            className="voxel"
            style={{
              transform: `translate3d(calc(${x} * var(--s)), calc(${y} * var(--s)), calc(${z} * var(--s)))`,
            }}
          >
            {FACES.map((f) => (
              <span key={f} className={`voxel-face voxel-${f}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
