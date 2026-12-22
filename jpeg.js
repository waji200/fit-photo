// Small changes to a finished JPEG, byte by byte, without compressing it again.

/** Write the print size into the file: 600 pixels at 300 dots per inch is 2 inches. @param {Uint8Array} bytes @param {number} dpi */
export function setDpi(bytes, dpi) {
  check(bytes)
  const jfif = bytes[2] === 0xff && bytes[3] === 0xe0 && String.fromCharCode(...bytes.slice(6, 10)) === 'JFIF'
  if (jfif) {
    const out = bytes.slice()
    out[13] = 1 // dots per inch
    out[14] = out[16] = dpi >> 8
    out[15] = out[17] = dpi & 255
    return out
  }
  const segment = [0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]
  return insert(bytes, 2, Uint8Array.from(segment))
}

/** Some forms also refuse a file that is too small. An empty comment makes it bigger and leaves the picture alone. @param {Uint8Array} bytes @param {number} size */
export function growTo(bytes, size) {
  check(bytes)
  let out = bytes
  while (out.length < size) {
    const length = Math.min(65533, Math.max(1, size - out.length - 4))
    const segment = new Uint8Array(length + 4).fill(0x20)
    segment.set([0xff, 0xfe, (length + 2) >> 8, (length + 2) & 255])
    out = insert(out, afterHeader(out), segment)
  }
  return out
}

/** Width and height as the file states them. @param {Uint8Array} bytes */
export function sizeOf(bytes) {
  check(bytes)
  for (let i = 2; i < bytes.length;) {
    const marker = bytes[i + 1]
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: (bytes[i + 7] << 8) + bytes[i + 8], height: (bytes[i + 5] << 8) + bytes[i + 6] }
    i += 2 + (bytes[i + 2] << 8) + bytes[i + 3]
  }
  return null
}

/** Names of the segments before the picture itself. Photos from a phone have an Exif one, with the place it was taken. @param {Uint8Array} bytes */
export function segments(bytes) {
  check(bytes)
  const out = []
  for (let i = 2; bytes[i] === 0xff && bytes[i + 1] !== 0xda; i += 2 + (bytes[i + 2] << 8) + bytes[i + 3]) out.push(bytes[i + 1])
  return out
}

const check = (bytes) => { if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('This is not a JPEG') }
const afterHeader = (bytes) => (bytes[3] === 0xe0 ? 4 + (bytes[4] << 8) + bytes[5] : 2)

function insert(bytes, at, extra) {
  const out = new Uint8Array(bytes.length + extra.length)
  out.set(bytes.subarray(0, at))
  out.set(extra, at)
  out.set(bytes.subarray(at), at + extra.length)
  return out
}
