import test from 'node:test';
import assert from 'node:assert/strict';
import { EntityMotion, angleDelta, recommendedInterpolationDelay, wrapAngle } from '../src/net-smoothing.js';

test('recommendedInterpolationDelay keeps the host shallow and gives laggy guests a deeper remote buffer', () => {
  assert.equal(recommendedInterpolationDelay(0, 0), 90);
  assert.equal(recommendedInterpolationDelay(15, 2), 100);
  assert.ok(recommendedInterpolationDelay(150, 30) >= 195);
  assert.equal(recommendedInterpolationDelay(9999, 9999), 260);
});

test('EntityMotion interpolates between buffered snapshots at a fixed delay', () => {
  const motion = new EntityMotion({ delayMs: 100 });
  motion.push(1000, { x: 0, y: 0, z: 0, yaw: 0 });
  motion.push(1050, { x: 1, y: 0.2, z: 2, yaw: 0 });
  motion.push(1100, { x: 2, y: 0.4, z: 4, yaw: 0 });
  const midway = motion.sample(1175); // render time 1075 → halfway between 1050 and 1100
  assert.ok(Math.abs(midway.x - 1.5) < 1e-9);
  assert.ok(Math.abs(midway.y - 0.3) < 1e-9);
  assert.ok(Math.abs(midway.z - 3) < 1e-9);
  const latest = motion.sample(1200); // render time 1100 → newest buffered sample
  assert.ok(Math.abs(latest.x - 2) < 1e-9);
  assert.ok(Math.abs(latest.y - 0.4) < 1e-9);
  assert.ok(Math.abs(latest.z - 4) < 1e-9);
});

test('EntityMotion removes snapshot stepping as the render clock advances', () => {
  const motion = new EntityMotion({ delayMs: 100 });
  motion.push(1000, { x: 0, z: 0 });
  motion.push(1050, { x: 1, z: 0 });
  motion.push(1100, { x: 2, z: 0 });
  let previous = null;
  let maxStep = 0;
  for (let now = 1150; now <= 1200; now += 5) {
    const x = motion.sample(now).x;
    if (previous != null) {
      assert.ok(x >= previous - 1e-9, 'motion must not move backwards while interpolating');
      maxStep = Math.max(maxStep, x - previous);
    }
    previous = x;
  }
  assert.ok(maxStep <= 0.1001, `expected 5ms steps of <= 0.1m, got ${maxStep}`);
  assert.ok(Math.abs(previous - 2) < 1e-9);
});

test('EntityMotion briefly extrapolates missing packets and clamps the lead', () => {
  const motion = new EntityMotion({ delayMs: 100, maxExtrapolationMs: 120 });
  motion.push(1000, { x: 0, z: 0 });
  motion.push(1050, { x: 0.25, z: 0 });
  const duringGap = motion.sample(1300); // render time 1200: 150ms after the newest sample, clamped to 120ms
  assert.ok(Math.abs(duringGap.x - 0.85) < 1e-9);
  const muchLater = motion.sample(5000);
  assert.ok(Math.abs(muchLater.x - 0.85) < 1e-9);
});

test('EntityMotion snaps immediately on respawns, teleports, and long stalls', () => {
  const motion = new EntityMotion({ delayMs: 100, snapDistance: 4.5 });
  motion.push(0, { x: 0, z: 0 });
  motion.push(50, { x: 20, z: 0 });
  assert.equal(motion.samples.length, 1, 'a large jump must not be animated across the map');
  assert.equal(motion.sample(1234).x, 20);

  const stalled = new EntityMotion({ delayMs: 100 });
  stalled.push(0, { x: 0, z: 0 });
  stalled.push(5000, { x: 1, z: 0 });
  assert.equal(stalled.samples.length, 1, 'a long stall starts a fresh buffer');
  assert.equal(stalled.sample(5000).x, 1);
});

test('EntityMotion takes the shortest path across the yaw wrap-around seam', () => {
  const motion = new EntityMotion({ delayMs: 0 });
  motion.push(0, { x: 0, z: 0, yaw: 3 });
  motion.push(100, { x: 0, z: 0, yaw: -3 });
  const midway = motion.sample(50);
  assert.ok(Math.abs(Math.abs(midway.yaw) - Math.PI) < 1e-6, `yaw should pass through π, got ${midway.yaw}`);
  assert.ok(Math.abs(wrapAngle(7.5) - (7.5 - Math.PI * 2)) < 1e-9);
  assert.ok(Math.abs(angleDelta(0.2, 0.5) - 0.3) < 1e-9);
});

test('EntityMotion ignores invalid positions before they reach a renderer', () => {
  const motion = new EntityMotion();
  motion.push(0, { x: NaN, z: 0 });
  motion.push(10, { x: 0, z: Infinity });
  assert.equal(motion.sample(100), null);
  motion.push(20, { x: 1, z: 2, yaw: undefined });
  assert.equal(motion.sample(20).yaw, 0);
});
