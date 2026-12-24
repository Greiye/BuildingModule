// Prop LOD distance swap, pure so it is unit-testable without a renderer.
// Beyond lodDist a GLB prop shows its two-box proxy; lodDist <= 0 disables LOD.
export const lodFar = (dist, lodDist) => lodDist > 0 && dist > lodDist;
export const lodState = (dist, lodDist) => lodFar(dist, lodDist) ? 'proxy' : 'model';
