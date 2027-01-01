import { PLAYER } from './config.js';
import { hasLineOfSight, isWalkableWorld } from './mapgen.js';

// Third-person observer camera offsets, from the preferred distance down to a
// close over-shoulder fallback. The final fallback is the teammate's own
// position so the camera can never be left inside/outside a wall when every
// offset behind them is blocked.
export const SPECTATOR_CAMERA_DISTANCES = Object.freeze([2.9, 2.3, 1.7, 1.1, 0.55]);

/**
 * Resolve a wall-safe camera point for a spectated teammate.
 * @param {{ grid: number[][] } | null} map
 * @param {{ x: number, z: number, yaw?: number }} target
 * @returns {{ x: number, z: number, distance: number }}
 */
export function resolveSpectatorCamera(map, target) {
  const yaw = target.yaw ?? 0;
  let x = target.x;
  let z = target.z;
  let distance = 0;
  if (!map) return { x, z, distance };
  for (const candidate of SPECTATOR_CAMERA_DISTANCES) {
    const tx = target.x - Math.sin(yaw) * candidate;
    const tz = target.z - Math.cos(yaw) * candidate;
    if (
      isWalkableWorld(map.grid, tx, tz, PLAYER.RADIUS * 0.75) &&
      hasLineOfSight(map.grid, target.x, target.z, tx, tz)
    ) {
      x = tx;
      z = tz;
      distance = candidate;
      break;
    }
  }
  return { x, z, distance };
}
