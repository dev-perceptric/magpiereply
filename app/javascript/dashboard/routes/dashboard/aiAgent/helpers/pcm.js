// Sound in the form Cartesia takes: 16-bit PCM, one channel, as base64.
export const CALL_RATE = 24_000;
const MAX_16 = 32_767;
const BYTES = 2;
// String.fromCharCode takes its bytes as arguments, and too many at once overflow the stack.
const CHUNK = 8192;

// Changes the sample rate of a stream piece by piece, without a click where two pieces meet.
export function resampler(from, to = CALL_RATE) {
  const step = from / to;
  const isDown = step > 1;
  let rest = new Float32Array(0);
  let at = 0;
  return piece => {
    const all = new Float32Array(rest.length + piece.length);
    all.set(rest);
    all.set(piece, rest.length);
    const out = [];
    // Going down, each new sample is the average of those it replaces. Going up, it's between its two neighbors.
    const need = Math.max(step, 1);
    while (at + need < all.length) {
      const i = Math.floor(at);
      if (isDown) {
        const replaced = all.subarray(i, Math.floor(at + step));
        out.push(replaced.reduce((sum, s) => sum + s, 0) / replaced.length);
      } else {
        out.push(all[i] + (all[i + 1] - all[i]) * (at - i));
      }
      at += step;
    }
    const used = Math.floor(at);
    rest = all.slice(used);
    at -= used;
    return Float32Array.from(out);
  };
}

export function toBase64(samples) {
  const view = new DataView(new ArrayBuffer(samples.length * BYTES));
  samples.forEach((sample, i) => {
    const clipped = Math.max(-1, Math.min(1, sample));
    view.setInt16(i * BYTES, Math.round(clipped * MAX_16), true);
  });
  const bytes = new Uint8Array(view.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(text);
}

export function fromBase64(text) {
  const bytes = Uint8Array.from(atob(text), char => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  return Float32Array.from(
    { length: Math.floor(bytes.length / BYTES) },
    (_, i) => view.getInt16(i * BYTES, true) / (MAX_16 + 1)
  );
}
