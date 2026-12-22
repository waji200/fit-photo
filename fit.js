// The sums: which part of the photo to use, and how hard to compress it.

export const mmToPixels = (mm, dpi) => Math.round((mm / 25.4) * dpi)

/**
 * The part of the photo that fills the frame. `zoom` is 1 when the photo only just covers it, x and y run from
 * -1 to 1 and move it as far as it can go without showing an edge.
 */
export function cropFor(photo, frame, { zoom = 1, x = 0, y = 0 } = {}) {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height) * Math.max(1, zoom)
  const width = Math.min(photo.width, frame.width / scale)
  const height = Math.min(photo.height, frame.height / scale)
  const clamp = (v) => Math.max(-1, Math.min(1, v))
  return { x: ((photo.width - width) / 2) * (1 + clamp(x)), y: ((photo.height - height) / 2) * (1 + clamp(y)), width, height }
}

/**
 * The best quality that stays under the limit.
 * @param {(quality: number) => Promise<Uint8Array>} encode @param {number} max in bytes
 */
export async function squeeze(encode, max, { best = 0.96, worst = 0.1, steps = 7 } = {}) {
  let good = await encode(best)
  if (good.length <= max) return { bytes: good, quality: best }
  let low = worst
  let high = best
  good = await encode(worst)
  if (good.length > max) return null
  let quality = worst
  for (let i = 0; i < steps; i++) {
    const middle = (low + high) / 2
    const bytes = await encode(middle)
    if (bytes.length <= max) { good = bytes; quality = middle; low = middle } else high = middle
  }
  return { bytes: good, quality }
}

/** How far a small photo is being stretched. Above 1 it gets blurry. */
export const stretch = (crop, frame) => frame.width / crop.width
