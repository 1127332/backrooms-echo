import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeServerUrl } from '../src/net.js';

test('public server addresses normalize to the /ws endpoint', () => {
  assert.equal(normalizeServerUrl('https://backrooms.example.com'), 'wss://backrooms.example.com/ws');
  assert.equal(normalizeServerUrl('https://backrooms.example.com/'), 'wss://backrooms.example.com/ws');
  assert.equal(normalizeServerUrl('http://192.168.1.5:8787'), 'ws://192.168.1.5:8787/ws');
  assert.equal(normalizeServerUrl('wss://game.example.com/ws'), 'wss://game.example.com/ws');
  assert.equal(normalizeServerUrl('wss://game.example.com/echo/'), 'wss://game.example.com/echo/ws');
  assert.equal(normalizeServerUrl('backrooms.example.com'), 'wss://backrooms.example.com/ws');
  assert.equal(normalizeServerUrl('  '), '');
  assert.throws(() => normalizeServerUrl('ftp://example.com'), /只支持/);
});
