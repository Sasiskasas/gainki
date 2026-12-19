import { expect, test } from 'vitest'
import { createRenderer } from './anatomyRenderer'

test('picking follows the nearest visible muscle as the body turns', () => {
  // A 1px/cm projection. The model extends from y=4px to y=184px.
  const canvas = {
    clientWidth: 100,
    clientHeight: 188,
    getContext: () => ({
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => {},
    }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 188 }),
  } as unknown as HTMLCanvasElement
  const viewer = createRenderer(canvas)
  const landmarks = [
    [58, 44],
    [72, 44],
    [74, 59],
    [54, 64],
    [80, 79],
    [58, 90],
    [60, 109],
    [64, 149],
  ]
  const sample = () => landmarks.map(([x, y]) => viewer.pick(x, y))
  viewer.draw(0)
  expect(sample()).toEqual(['Chest', 'Shoulders', 'Biceps', 'Core', 'Forearms', 'Quads', 'Quads', 'Calves'])
  expect(viewer.pick(50, 44)).toBe('Chest')
  expect(viewer.pick(0, 0)).toBe('')
  viewer.draw(Math.PI, 'Glutes', '', { Back: 3, Glutes: 7 })
  expect(sample()).toEqual([
    'Back',
    'Shoulders',
    'Triceps',
    'Back',
    'Forearms',
    'Glutes',
    'Hamstrings',
    'Calves',
  ])
  viewer.dispose()
})
