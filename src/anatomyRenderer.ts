import { buildModel } from './anatomyModel'

type Color = [r: number, g: number, b: number]

function tone(group: string, selected: string, hovered: string, coverage?: Record<string, number>): Color {
  if (!group) return [222, 221, 214]
  if (group === hovered) return [245, 113, 78]
  if (group === selected) return [235, 65, 39]
  if (coverage) {
    const intensity = (coverage[group] || 0) / Math.max(1, ...Object.values(coverage))
    if (intensity) return [250 - 29 * intensity, 191 - 145 * intensity, 167 - 142 * intensity]
  }
  return [161, 160, 155]
}

// Orthographic projection into a small depth and picking buffer. Rendering
// straight to canvas keeps the same model usable without GPU/WebGL support.
// The buffers are reused; the viewer only asks for a frame when it changes.
export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas 2D context unavailable')
  const ctx = context
  const model = buildModel()
  const capacity = Math.max(...model.map((m) => m.geometry.attributes.position.count))
  const xs = new Float32Array(capacity),
    ys = new Float32Array(capacity)
  const zs = new Float32Array(capacity),
    light = new Float32Array(capacity)
  let width = 0,
    height = 0
  let image: ImageData, depth: Float32Array, hits: Uint8Array

  function resize() {
    // Limit both projected area and fragment work on high-DPI phones.
    const ratio = Math.min(2, 960 / Math.max(1, canvas.clientHeight))
    width = canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio))
    height = canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    image = ctx.createImageData(width, height)
    depth = new Float32Array(width * height)
    hits = new Uint8Array(width * height)
  }
  function draw(angle: number, selected = '', hovered = '', coverage?: Record<string, number>) {
    if (!width) resize()
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    const scale = Math.min(height / 188, width / 91)
    const pixels = image.data
    pixels.fill(0)
    depth.fill(-Infinity)
    hits.fill(0)

    for (const [id, { geometry, group }] of model.entries()) {
      const [red, green, blue] = tone(group, selected, hovered, coverage)
      const { position, normal } = geometry.attributes
      const indices = geometry.index!.array
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i)
        xs[i] = width / 2 + (x * cos + z * sin) * scale
        ys[i] = height / 2 + (90 - y) * scale
        zs[i] = z * cos - x * sin
        const nx = normal.getX(i) * cos + normal.getZ(i) * sin
        const nz = normal.getZ(i) * cos - normal.getX(i) * sin
        const diffuse = -0.41 * nx + 0.57 * normal.getY(i) + 0.71 * nz
        light[i] = 0.55 + 0.56 * Math.max(0, diffuse) + 0.04 * Math.max(0, nz)
      }
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i],
          b = indices[i + 1],
          c = indices[i + 2]
        const bx = xs[b] - xs[a],
          by = ys[b] - ys[a]
        const cx = xs[c] - xs[a],
          cy = ys[c] - ys[a]
        const det = bx * cy - cx * by
        // Discard back-facing triangles. Screen Y points down.
        if (det >= 0) continue
        const left = Math.max(0, Math.ceil(Math.min(xs[a], xs[b], xs[c])))
        const right = Math.min(width - 1, Math.max(xs[a], xs[b], xs[c]))
        const top = Math.max(0, Math.ceil(Math.min(ys[a], ys[b], ys[c])))
        const bottom = Math.min(height - 1, Math.max(ys[a], ys[b], ys[c]))
        for (let y = top; y <= bottom; y++) {
          const dy = y - ys[a]
          for (let x = left; x <= right; x++) {
            const dx = x - xs[a]
            const u = (dx * cy - dy * cx) / det
            const v = (dy * bx - dx * by) / det
            if (u < 0 || v < 0 || u + v > 1) continue
            const z = (1 - u - v) * zs[a] + u * zs[b] + v * zs[c]
            const p = y * width + x
            if (z <= depth[p]) continue
            hits[p] = id + 1
            depth[p] = z
            const shade = (1 - u - v) * light[a] + u * light[b] + v * light[c]
            pixels[4 * p] = red * shade
            pixels[4 * p + 1] = green * shade
            pixels[4 * p + 2] = blue * shade
            pixels[4 * p + 3] = 255
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0)
  }
  function pick(clientX: number, clientY: number) {
    if (!width) return ''
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor(((clientX - rect.left) * width) / rect.width)
    const y = Math.floor(((clientY - rect.top) * height) / rect.height)
    const center = y * width + x
    // Narrow gaps between neighbouring muscle fibres are hard to hit on
    // small displays. Let taps there snap to the nearest visible muscle.
    const radius = Math.max(2, Math.round(height / 82))
    for (let d = 0; d <= radius; d++) {
      for (const offset of [d, -d, d * width, -d * width]) {
        const group = model[hits[center + offset] - 1]?.group
        if (group) return group
      }
    }
    return ''
  }
  return { draw, resize, pick, dispose: () => model.forEach(({ geometry }) => geometry.dispose()) }
}
