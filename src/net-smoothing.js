// Small, dependency-free motion buffer used to smooth remote entities that
// arrive at the server snapshot rate. The renderer draws slightly in the past
// (INTERPOLATION_DELAY_MS) so packet jitter does not turn into visible steps.

const TAU = Math.PI * 2;

export const INTERPOLATION_DELAY_MS = 90;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Remote entity buffers must cover round-trip + network jitter. Local input is
// never passed through this delay; only other players / monsters on the client.
export function recommendedInterpolationDelay(pingMs = 0, jitterMs = 0) {
  const rtt = Number.isFinite(Number(pingMs)) ? Math.max(0, Number(pingMs)) : 0;
  const jitter = Number.isFinite(Number(jitterMs)) ? Math.max(0, Number(jitterMs)) : 0;
  return Math.round(Math.min(260, Math.max(90, 90 + rtt * 0.35 + jitter * 2.2)));
}

export function wrapAngle(angle) {
  let value = angle;
  while (value > Math.PI) value -= TAU;
  while (value < -Math.PI) value += TAU;
  return value;
}

export function angleDelta(from, to) {
  return wrapAngle(to - from);
}

export class EntityMotion {
  constructor(options = {}) {
    this.delayMs = options.delayMs ?? INTERPOLATION_DELAY_MS;
    this.historyMs = options.historyMs ?? 1200;
    this.maxExtrapolationMs = options.maxExtrapolationMs ?? 120;
    this.snapDistance = options.snapDistance ?? 4.5;
    this.samples = [];
    this.out = { x: 0, y: 0, z: 0, yaw: 0 };
  }

  reset() {
    this.samples.length = 0;
  }

  _store(sample) {
    const last = this.samples[this.samples.length - 1];
    if (last && last.t === sample.t) {
      Object.assign(last, sample);
      return;
    }
    this.samples.push(sample);
    while (this.samples.length > 2 && this.samples[0].t < sample.t - this.historyMs) {
      this.samples.shift();
    }
    if (this.samples.length > 80) this.samples.splice(0, this.samples.length - 80);
  }

  /** Add one authoritative sample. `now` must be monotonic (performance.now). */
  push(now, state) {
    const x = Number(state?.x);
    const z = Number(state?.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    const sample = {
      t: now,
      x,
      y: Number.isFinite(Number(state?.y)) ? Number(state.y) : 0,
      z,
      yaw: Number.isFinite(Number(state?.yaw)) ? Number(state.yaw) : 0,
    };
    const last = this.samples[this.samples.length - 1];
    if (
      last &&
      (Math.hypot(x - last.x, z - last.z) > this.snapDistance || now - last.t > this.historyMs)
    ) {
      // A respawn, restart or long stall should not be animated across the map.
      this.samples.length = 0;
    }
    this._store(sample);
  }

  /** Return the interpolated (or briefly extrapolated) state for `now`. */
  sample(now) {
    const samples = this.samples;
    if (!samples.length) return null;
    const out = this.out;
    const targetTime = now - this.delayMs;
    if (samples.length === 1 || targetTime <= samples[0].t) {
      const first = samples[0];
      out.x = first.x;
      out.y = first.y;
      out.z = first.z;
      out.yaw = wrapAngle(first.yaw);
      return out;
    }
    const last = samples[samples.length - 1];
    if (targetTime >= last.t) {
      const previous = samples[samples.length - 2];
      const span = previous ? last.t - previous.t : 0;
      const ahead = Math.min(Math.max(0, targetTime - last.t), this.maxExtrapolationMs);
      const factor = span > 0 ? ahead / span : 0;
      out.x = last.x + (last.x - previous.x) * factor;
      out.y = last.y + (last.y - previous.y) * factor;
      out.z = last.z + (last.z - previous.z) * factor;
      out.yaw = wrapAngle(last.yaw + angleDelta(previous.yaw, last.yaw) * factor);
      return out;
    }
    let index = samples.length - 2;
    while (index > 0 && samples[index].t > targetTime) index -= 1;
    const a = samples[index];
    const b = samples[index + 1];
    const span = b.t - a.t;
    const alpha = span > 0 ? clamp((targetTime - a.t) / span, 0, 1) : 0;
    out.x = a.x + (b.x - a.x) * alpha;
    out.y = a.y + (b.y - a.y) * alpha;
    out.z = a.z + (b.z - a.z) * alpha;
    out.yaw = wrapAngle(a.yaw + angleDelta(a.yaw, b.yaw) * alpha);
    return out;
  }
}
