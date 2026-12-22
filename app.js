import { cropFor, mmToPixels, squeeze, stretch } from './fit.js'
import { growTo, setDpi } from './jpeg.js'

const $ = (id) => document.getElementById(id)

// Only sizes that were read on an official page have a name and a link. The rest is up to you.
const PRESETS = [
  { name: 'something square', width: 600, height: 600, max: 240 },
  { name: 'a print of 35 × 45 mm', width: 35, height: 45, unit: 'mm', max: 1000 },
  { name: 'a small upload', width: 300, height: 400, max: 100 },
  { name: 'a UK passport, online', width: 900, height: 1200, min: 50, max: 10000, source: 'https://www.gov.uk/photos-for-passports/digital-photo-rules', says: 'GOV.UK asks for at least 600 × 750 pixels and 50 KB to 10 MB' },
  { name: 'an Indian visa from Pakistan, online', width: 600, height: 600, min: 10, max: 300, source: 'https://india.org.pk/pages.php?id=136', says: 'the High Commission asks for a square JPEG of 10 to 300 KB' },
  { name: 'something else', width: 600, height: 800 },
]

/** @type {{ image: ImageBitmap | HTMLImageElement, width: number, height: number, name: string } | null} */
let photo = null
let place = { zoom: 1, x: 0, y: 0 }
let turn = 0
let timer
let link

$('preset').append(...PRESETS.map((p, i) => new Option(p.name, String(i))))
$('preset').onchange = () => { usePreset(PRESETS[Number($('preset').value)]); layout() }
function usePreset(p) {
  $('width').value = p.width
  $('height').value = p.height
  $('unit').value = p.unit ?? 'px'
  $('min').value = p.min ?? ''
  $('max').value = p.max ?? ''
  $('source').replaceChildren(...(p.source ? [`On 22 December 2026, ${p.says}. `, Object.assign(document.createElement('a'), { href: p.source, textContent: 'Check it there', rel: 'noopener', target: '_blank' }), '.'] : []))
}

function frame() {
  const mm = $('unit').value === 'mm'
  const dpi = Number($('dpi').value) || 300
  const px = (id) => { const v = Number($(id).value); return Math.max(1, Math.min(8000, mm ? mmToPixels(v, dpi) : Math.round(v))) || 1 }
  return { width: px('width'), height: px('height'), dpi }
}

/** Give the frame the shape of the form, as big as there is room for. */
function layout() {
  $('dpi-label').hidden = $('unit').value !== 'mm'
  const f = frame()
  const room = $('frame').parentElement.clientWidth
  const scale = Math.min(room / f.width, 460 / f.height)
  $('frame').style.width = `${Math.round(f.width * scale)}px`
  $('frame').style.height = `${Math.round(f.height * scale)}px`
  draw()
}

function draw() {
  const view = $('view')
  const ratio = devicePixelRatio || 1
  view.width = Math.round(view.clientWidth * ratio)
  view.height = Math.round(view.clientHeight * ratio)
  $('pick').hidden = Boolean(photo)
  $('try').hidden = Boolean(photo)
  $('other').hidden = !photo
  $('zoom').parentElement.hidden = !photo
  if (!photo) return
  paint(view, cropFor(photo, frame(), place))
  clearTimeout(timer)
  timer = setTimeout(make, 150)
}

/** Shrink in halves first, because one big step makes a photo look jagged. */
function paint(canvas, crop) {
  let source = photo.image
  let { x, y, width, height } = crop
  while (width > canvas.width * 2 && height > canvas.height * 2) {
    const half = new OffscreenCanvas(Math.ceil(width / 2), Math.ceil(height / 2))
    const c = half.getContext('2d')
    c.imageSmoothingQuality = 'high'
    c.drawImage(source, x, y, width, height, 0, 0, half.width, half.height)
    source = half
    x = y = 0
    width = half.width
    height = half.height
  }
  const c = canvas.getContext('2d')
  c.fillStyle = '#fff' // see-through pictures get a white background
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.imageSmoothingQuality = 'high'
  c.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height)
}

const kb = (bytes) => { const n = bytes / 1000; return n >= 1000 ? `${(n / 1000).toFixed(1)} MB` : `${n < 10 ? n.toFixed(1) : Math.floor(n)} KB` }

async function make() {
  const mine = ++turn
  const f = frame()
  const min = Number($('min').value) * 1000 || 0
  const max = Number($('max').value) * 1000 || Infinity
  const crop = cropFor(photo, f, place)
  const canvas = new OffscreenCanvas(f.width, f.height)
  paint(canvas, crop)
  // a KB is 1000 bytes here, the stricter reading, so the file passes either way
  const made = await squeeze(async (quality) => new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality })).arrayBuffer()), max)
  if (mine !== turn) return
  const say = (text, warn) => Object.assign(document.createElement('span'), { textContent: text, className: warn ? 'warn' : '' })
  const save = $('save')
  if (!made || min > max) {
    save.setAttribute('aria-disabled', 'true')
    $('report').replaceChildren(say(min > max ? 'The smallest size is bigger than the largest.' : `${f.width} × ${f.height} pixels don’t fit in ${kb(max)}, not even at the lowest quality.`, true))
    return
  }
  // room for the "smallest size" counts in 1024s, again so that it passes either way
  const bytes = growTo(setDpi(made.bytes, f.dpi), Math.min(min * 1.024, max))
  const lines = [Object.assign(document.createElement('b'), { textContent: `${f.width} × ${f.height} pixels, ${kb(bytes.length)}` })]
  const blur = stretch(crop, f)
  if (blur > 1.15) lines.push(say(`This part of your photo is only ${Math.round(crop.width)} pixels wide, so it looks soft. A bigger photo, or less close, is sharper.`, true))
  else if (made.quality < 0.45) lines.push(say('It had to be squeezed hard to get this small. Look closely before you send it.', true))
  $('report').replaceChildren(...lines)
  if (link) URL.revokeObjectURL(link)
  link = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))
  save.href = link
  save.download = `${photo.name}-${f.width}x${f.height}.jpg`
  save.setAttribute('aria-disabled', 'false')
}

async function open(file) {
  if (!file) return
  try {
    const image = file.type === 'image/svg+xml' ? await fromSvg(file) : await createImageBitmap(file, { imageOrientation: 'from-image' })
    photo = { image, width: image.width, height: image.height, name: (file.name ?? 'photo').replace(/\.\w+$/, '') || 'photo' }
    place = { zoom: 1, x: 0, y: 0 }
    $('zoom').value = '1'
    draw()
  } catch {
    $('report').replaceChildren(Object.assign(document.createElement('span'), { className: 'warn', textContent: /hei[cf]/i.test(`${file.type} ${file.name}`) ? 'This browser can’t open HEIC photos from an iPhone. Safari can, or share the photo as a JPEG first.' : 'That file isn’t a picture that this browser can open.' }))
  }
}
async function fromSvg(file) {
  const image = new Image()
  image.src = URL.createObjectURL(file)
  await image.decode()
  return image
}

$('pick').onclick = $('other').onclick = () => $('file').click()
$('file').onchange = () => { open($('file').files[0]); $('file').value = '' }
$('try').onclick = async () => open(new File([await (await fetch('sample.svg')).blob()], 'drawing.svg', { type: 'image/svg+xml' }))
for (const id of ['width', 'height', 'unit', 'dpi', 'min', 'max']) $(id).oninput = () => { $('preset').value = String(PRESETS.length - 1); $('source').replaceChildren(); layout() }
$('ask').onsubmit = (e) => e.preventDefault()
$('zoom').oninput = () => { place.zoom = Number($('zoom').value); draw() }

const move = (dx, dy) => {
  if (!photo) return
  const crop = cropFor(photo, frame(), place)
  const shown = $('view').clientWidth / crop.width
  const go = (value, by, spare) => (spare > 0.5 ? Math.max(-1, Math.min(1, value - by / shown / (spare / 2))) : value)
  place.x = go(place.x, dx, photo.width - crop.width)
  place.y = go(place.y, dy, photo.height - crop.height)
  draw()
}
let from = null
$('frame').onpointerdown = (e) => { if (photo) { from = { x: e.clientX, y: e.clientY }; $('frame').setPointerCapture(e.pointerId) } }
$('frame').onpointermove = (e) => { if (from) { move(e.clientX - from.x, e.clientY - from.y); from = { x: e.clientX, y: e.clientY } } }
$('frame').onpointerup = $('frame').onpointercancel = () => { from = null }
$('frame').onwheel = (e) => { if (photo) { e.preventDefault(); place.zoom = Math.max(1, Math.min(4, place.zoom * (1 - e.deltaY / 600))); $('zoom').value = String(place.zoom); draw() } }
$('frame').onkeydown = (e) => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (d) { e.preventDefault(); move(...d) } }
document.ondragover = (e) => { e.preventDefault(); $('frame').classList.add('over') }
document.ondragleave = () => $('frame').classList.remove('over')
document.ondrop = (e) => { e.preventDefault(); $('frame').classList.remove('over'); open(e.dataTransfer.files[0]) }
document.onpaste = (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) open(f) }
addEventListener('resize', layout)

usePreset(PRESETS[0])
layout()
