import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HORDE_SPRITE_KINDS,
  HORDE_SPRITE_SIZE,
  getSpriteTexture,
} from '../src/textures.js';

test('v1.18 Level ! horde picture is one dense sprite containing every entity family', () => {
  const sprite = getSpriteTexture('horde');
  assert.ok(sprite, 'the horde sprite must exist');
  assert.equal(sprite.w, 512);
  assert.equal(sprite.h, 320);
  assert.deepEqual(HORDE_SPRITE_SIZE, { w: 512, h: 320 });
  assert.equal(sprite.data.length, 512 * 320);
  assert.equal(sprite.data.constructor.name, 'Uint8Array');
  // texture.data is a byte array, so the palette must not overflow 255.
  assert.ok(sprite.palette.length > 2 && sprite.palette.length <= 256, `palette is ${sprite.palette.length}`);
  let maxIndex = 0;
  let filled = 0;
  for (const index of sprite.data) {
    if (index) filled += 1;
    if (index > maxIndex) maxIndex = index;
  }
  assert.ok(maxIndex < sprite.palette.length, 'every pixel must reference a real palette colour');
  assert.ok(filled / sprite.data.length > 0.4, 'the picture must be dense, not a few stray pixels');
  assert.equal(HORDE_SPRITE_KINDS.length, 11, 'all eleven entity families must be in the picture');
  assert.deepEqual(
    [...HORDE_SPRITE_KINDS].sort(),
    ['bacteria', 'clump', 'deathmoth', 'faceling', 'hound', 'partygoer', 'scratcher', 'skinstealer', 'smiler', 'watcher', 'wretch'],
  );
  // The bottom rows are grounded (the front rank fills the floor edge).
  let bottomFilled = 0;
  for (let x = 0; x < sprite.w; x += 1) {
    if (sprite.data[(sprite.h - 1) * sprite.w + x]) bottomFilled += 1;
  }
  assert.ok(bottomFilled > 120, 'the front rank must reach the bottom edge of the picture');
  // Deterministic: the cached sprite is identical across calls.
  assert.equal(getSpriteTexture('horde'), sprite);
});

test('v1.18 individual entity sprites remain intact alongside the horde picture', () => {
  for (const kind of HORDE_SPRITE_KINDS) {
    const sprite = getSpriteTexture(kind);
    assert.ok(sprite?.w > 0 && sprite?.h > 0, `${kind} should still have its own sprite`);
    assert.ok(sprite.data.some((value) => value !== 0), `${kind} sprite should not be empty`);
  }
});
