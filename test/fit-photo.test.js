import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cropFor, mmToPixels, squeeze } from '../fit.js'
import { growTo, segments, setDpi, sizeOf } from '../jpeg.js'

// 2 × 1 pixels, with a JFIF header
const TINY = Uint8Array.from(atob('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAIBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z'), (c) => c.charCodeAt(0))

test('crops to the shape of the form, in the middle unless you move it', () => {
  const photo = { width: 4000, height: 3000 }
  assert.deepEqual(cropFor(photo, { width: 600, height: 600 }), { x: 500, y: 0, width: 3000, height: 3000 })
  assert.deepEqual(cropFor(photo, { width: 600, height: 600 }, { zoom: 2, x: 1, y: -1 }), { x: 2500, y: 0, width: 1500, height: 1500 })
  assert.equal(cropFor(photo, { width: 600, height: 600 }, { x: 99 }).x, 1000)
  const same = cropFor({ width: 100, height: 100 }, { width: 600, height: 600 }, { zoom: 0.2 })
  assert.deepEqual(same, { x: 0, y: 0, width: 100, height: 100 })
})

test('finds the best quality under the limit', async () => {
  const sizes = []
  const encode = async (q) => { sizes.push(q); return new Uint8Array(Math.round(q * 1000)) }
  const r = await squeeze(encode, 500)
  assert.ok(r.bytes.length <= 500 && r.bytes.length > 485, String(r.bytes.length))
  assert.ok(sizes.length <= 9)
  assert.equal((await squeeze(encode, 5000)).quality, 0.96)
  assert.equal(await squeeze(encode, 50), null)
})

test('writes the print size without touching the picture', () => {
  const out = setDpi(TINY, 300)
  assert.equal(out.length, TINY.length)
  assert.deepEqual([...out.slice(13, 18)], [1, 1, 44, 1, 44])
  assert.deepEqual(sizeOf(out), sizeOf(TINY))
  const bare = Uint8Array.from([...TINY.slice(0, 2), ...TINY.slice(20)])
  assert.deepEqual(setDpi(bare, 300), out)
})

test('grows a file to exactly the size a form wants', () => {
  for (const size of [TINY.length + 5, 5000, 65_600, 200_000]) {
    const out = growTo(TINY, size)
    assert.equal(out.length, size)
    assert.deepEqual(sizeOf(out), sizeOf(TINY))
    assert.equal(segments(out)[0], 0xe0)
  }
  assert.equal(growTo(TINY, 10), TINY)
  assert.throws(() => growTo(Uint8Array.from([1, 2, 3]), 10), /not a JPEG/)
})

test('millimetres at 300 dots per inch', () => {
  assert.equal(mmToPixels(35, 300), 413)
  assert.equal(mmToPixels(45, 300), 531)
  assert.equal(mmToPixels(51, 300), 602)
})
