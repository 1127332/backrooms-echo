// Shared trigger geometry for seams/portals. A portal either has an authored
// axis-aligned trigger box (the whole floor corner/alcove) or the legacy
// circular radius used by small target-only anchors.
export function portalTriggerBox(portal) {
  return portal?.trigger ?? null;
}

export function portalCenter(portal) {
  const trigger = portalTriggerBox(portal);
  if (!trigger) return { x: portal.x, z: portal.z };
  return {
    x: (trigger.x0 + trigger.x1) / 2,
    z: (trigger.z0 + trigger.z1) / 2,
  };
}

export function portalContains(portal, x, z, margin = 0) {
  if (!portal) return false;
  const trigger = portalTriggerBox(portal);
  if (trigger) {
    return x >= trigger.x0 - margin
      && x <= trigger.x1 + margin
      && z >= trigger.z0 - margin
      && z <= trigger.z1 + margin;
  }
  return Math.hypot(x - portal.x, z - portal.z) <= (portal.radius ?? 1.35) + margin;
}
