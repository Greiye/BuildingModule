// Comfort by USE, not radius: a comfort item does nothing until a player actually
// uses it (sit, sleep, warm up, eat, read). No aura, no standing-nearby bonus —
// the buff is earned by the verb, scaled by how long they keep doing it.
export const COMFORT_VERBS = { sit: 'Sit', sleep: 'Sleep', warm: 'Warm up', eat: 'Eat', read: 'Read', admire: 'Admire' };

/** Buff from using one comfort item. Returns null for non-comfort decor. */
export function useComfort(def, secondsUsed = 10) {
  if (!def?.comfort) return null;
  const level = def.comfort;
  return {
    verb: def.use || 'sit', level,
    // rested minutes: base per level, capped by time actually spent using it
    restedMinutes: Math.min(level * 5, Math.floor(secondsUsed / 2) + level),
    staminaRegenMul: 1 + level * 0.1,
  };
}

/** Comfort items placed in a world, for UI/stats. Availability only — no radius sum. */
export function comfortItems(world) {
  const out = [];
  for (const d of world.decor.values()) {
    const def = world.decorDefs[d.type];
    if (def?.comfort) out.push({ id: d.id, type: d.type, name: def.name, comfort: def.comfort, use: def.use || 'sit', pos: d.pos });
  }
  return out;
}
