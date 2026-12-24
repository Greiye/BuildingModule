// Tier upgrade in place (Rust/Ark style): same geometry, stronger material.
// Data-only chains; resource cost is zero for now (catalog resourceCost pattern).
export const MATERIAL_TIERS = {
  thatch: 'wood', wood: 'core', core: 'stone',
  plaster: 'brick', brick: 'stone', stone: 'marble', marble: 'iron', iron: null,
};
export const nextTier = mat => MATERIAL_TIERS[mat] ?? null;

/** Upgrade every node in `keys` one tier. One undo step (grouped replaces).
    Returns { changed, byPair } — geometry, paint and hp fractions untouched. */
export function upgradeTier(world, keys) {
  const groups = new Map();
  for (const k of keys) {
    const c = world.node(k); if (!c) continue;
    const to = nextTier(c.m); if (!to || !world.mats[to]) continue;
    if (!groups.has(to)) groups.set(to, []);
    groups.get(to).push(k);
  }
  let changed = 0; const byPair = {};
  for (const [to, ks] of groups) {
    const from = world.node(ks[0]).m;
    world.replace(ks, to, { group: 'tier-upgrade' });
    changed += ks.length; byPair[`${from}→${to}`] = ks.length;
  }
  return { changed, byPair, cost: 0 };
}
