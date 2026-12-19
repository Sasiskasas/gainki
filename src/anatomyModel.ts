import { BufferGeometry, Float32BufferAttribute } from 'three'

// Cross sections of the model, in centimetres from the floor. A muscle
// follows its underlying limb, wrapping between two angles (front = 0°).
type Section = [height: number, x: number, z: number, radiusX: number, radiusZ: number]
type Band = [height: number, startAngle: number, endAngle: number, thickness: number]
export interface Surface {
  geometry: BufferGeometry
  group: string
}

// Shape-preserving Hermite interpolation keeps narrow sections (such as
// the wrist) smooth without allowing a radius to become negative.
function sample(rows: number[][], y: number) {
  let index = 0
  while (index < rows.length - 2 && y < rows[index + 1][0]) index++
  const start = rows[index],
    end = rows[index + 1]
  const h = end[0] - start[0]
  const t = Math.min(1, Math.max(0, (y - start[0]) / h))
  return start.slice(1).map((value, i) => {
    const slope = (j: number) => (rows[j + 1][i + 1] - rows[j][i + 1]) / (rows[j + 1][0] - rows[j][0])
    const tangent = (j: number) => {
      if (j === 0 || j === rows.length - 1) return slope(index)
      const a = slope(j - 1),
        b = slope(j)
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
    }
    return (
      value +
      (end[i + 1] - value) * t * t * (3 - 2 * t) +
      h * t * (1 - t) * (tangent(index) * (1 - t) - tangent(index + 1) * t)
    )
  })
}

function surface(rows: Section[], side: number, group = '', band?: Band[]): Surface {
  const vertices: number[] = [],
    indices: number[] = []
  const curve = band || rows
  const bottom = curve[curve.length - 1][0]
  const length = curve[0][0] - bottom
  const steps = Math.max(curve.length * 2, Math.ceil(length * 0.85))
  const ring = band ? 13 : length > 15 ? 32 : 14
  for (let j = 0; j <= steps; j++) {
    const y = bottom + (length * j) / steps
    const [x, z, width, depth] = sample(rows, y)
    const [a, b, lift] = band ? sample(band, y) : [0, 360, 0]
    for (let i = 0; i < ring; i++) {
      const u = i / (ring - (band ? 1 : 0))
      const radians = ((a + u * (b - a)) * Math.PI) / 180
      const bump = band ? 0.06 + lift * Math.sin(Math.PI * u) ** 0.68 : 0
      vertices.push(
        side * (x + (width + bump) * Math.sin(radians)),
        y,
        z + (depth + bump) * Math.cos(radians),
      )
      if (j > 0 && (!band || i < ring - 1)) {
        const l = j * ring + i,
          r = j * ring + ((i + 1) % ring)
        if (side > 0) indices.push(l - ring, r - ring, l, l, r - ring, r)
        else indices.push(l - ring, l, r - ring, l, r, r - ring)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return { geometry, group }
}

export function buildModel() {
  const torso: Section[] = [
    [162, 0, -0.5, 5.6, 6.4],
    [157, 0, -1, 5.8, 6.2],
    [153, 0, -1, 7.6, 6.5],
    [148, 0, -0.8, 16, 8.8],
    [144, 0, 0, 18.8, 10.1],
    [136, 0, 0, 17.9, 11],
    [130, 0, -0.3, 16.4, 10.5],
    [117, 0, -0.3, 13.2, 9.2],
    [111, 0, 0, 12.6, 8.8],
    [101, 0, 0, 14.6, 9.8],
    [94, 0, -0.6, 15, 10.3],
    [87, 0, 0, 10.6, 7.3],
    [84, 0, 0.8, 3.2, 4],
    [83.5, 0, 0.8, 0.2, 0.2],
  ]
  const head: Section[] = [
    [180, 0, -0.8, 0.2, 0.3],
    [179, 0, -0.8, 3.8, 5],
    [177, 0, -0.7, 6, 7.7],
    [173.4, 0, -0.6, 7.4, 9.2],
    [170, 0, -0.4, 7.5, 9.4],
    [168.3, 0, -0.4, 7.2, 9.2],
    [166, 0, 0.3, 6.96, 8.6],
    [161, 0, 1.8, 5.8, 6.5],
    [158.5, 0, 4.6, 3.4, 3.7],
    [157.7, 0, 5.2, 0.5, 0.5],
  ]
  const arm: Section[] = [
    [148.5, 18.7, 0.2, 0.5, 0.5],
    [146, 19.6, -0.2, 4.3, 5.5],
    [141, 20.7, 0.1, 5.9, 6.9],
    [134, 22.1, 0.1, 5.1, 5.8],
    [126, 23.9, -0.3, 4.65, 5.3],
    [117, 26.4, -0.6, 3.8, 4.1],
    [113, 27.5, -0.7, 3.7, 4],
    [106, 30, 0.1, 4.1, 4.5],
    [91, 34.8, 2.8, 2.7, 2.6],
    [86, 36.3, 3.7, 2.5, 2.4],
    [83, 37, 4.1, 2.8, 3.4],
    [78, 38.3, 4.7, 2.6, 3.5],
    [76.5, 38.4, 4.7, 1.5, 3],
    [76, 38.5, 4.7, 0.2, 0.2],
  ]
  const leg: Section[] = [
    [100, 8, 0, 3, 4.4],
    [96, 7.7, -0.1, 7.5, 9.3],
    [89, 8, 0, 8.2, 10.3],
    [81, 8.9, 0.8, 8.4, 9.6],
    [75, 9.4, 1, 7.9, 9.2],
    [64, 10.4, 1.7, 6, 7],
    [54, 10.9, 1.7, 5, 5.4],
    [51, 11.1, 1.8, 5, 5.6],
    [46, 11.5, 0.8, 4.8, 5.1],
    [37, 12.4, -0.7, 5.7, 6.5],
    [28, 12.9, -0.8, 4.7, 5.7],
    [13, 13.6, -0.2, 2.8, 3.8],
    [7, 13.8, 0, 3, 4.1],
    [4, 13.8, -0.4, 2.7, 3.9],
    [2, 13.8, 0, 0.4, 0.4],
  ]
  const shapes = [surface(torso, 1), surface(head, 1)]

  for (const side of [-1, 1]) {
    const muscle = (rows: Section[], group: string, band: Band[]) =>
      shapes.push(surface(rows, side, group, band))
    shapes.push(surface(arm, side), surface(leg, side))
    // Ear, palm, thumb and fingers.
    shapes.push(
      surface(
        [
          [169, 7, 0, 0.2, 0.3],
          [167.6, 7.3, 0.1, 1, 1.5],
          [164, 7, 0.4, 0.6, 1],
          [163.5, 6.8, 0.8, 0.3, 0.3],
        ],
        side,
      ),
    )
    shapes.push(
      surface(
        [
          [84.5, 36.5, 5.3, 0.4, 0.4],
          [81.4, 36.4, 7.4, 1.4, 1.6],
          [77.8, 35, 10.2, 0.9, 1],
          [77, 35.1, 10.4, 0.2, 0.2],
        ],
        side,
      ),
    )
    for (let i = 0; i < 4; i++) {
      const x = 37.5 + 0.55 * i,
        z = 7.1 - i * 1.55,
        tip = [70.5, 69.8, 70.7, 72.3][i]
      shapes.push(
        surface(
          [
            [79, x, z, 0.5, 0.7],
            [77, x, z, 1.1, 0.95],
            [73.7, x + 0.2, z, 1, 0.8],
            [tip + 0.7, x - 0.5, z, 0.7, 0.7],
            [tip, x - 0.7, z, 0.1, 0.1],
          ],
          side,
        ),
      )
    }
    shapes.push(
      surface(
        [
          [10, 14, 0.8, 1, 3],
          [7, 14.2, 1.6, 3.1, 5.9],
          [4, 15.7, 5.5, 4.2, 10.5],
          [2, 16.1, 7.2, 4.5, 12.3],
          [0.6, 16.2, 7.2, 4.3, 12.2],
          [0, 16.2, 7, 0.2, 0.2],
        ],
        side,
      ),
    )

    muscle(torso, 'Chest', [
      [147, 34, 57, 0.1],
      [145, 5, 62, 1.45],
      [141, 1, 66, 2.25],
      [136.5, 1, 59, 2.65],
      [132, 2, 41, 1.35],
      [131, 12, 25, 0.1],
    ])
    for (let i = 0; i < 3; i++) {
      const y = 131 - i * 6.5
      muscle(torso, 'Core', [
        [y, 3, 21, 0.1],
        [y - 1.5, 1.5, 25, 1.2],
        [y - 4.5, 1.5, 25, 1.45],
        [y - 6, 3, 24, 0.1],
      ])
      muscle(torso, 'Core', [
        [y + 3, 55, 59, 0.1],
        [y, 30, 65, 0.95],
        [y - 3, 27, 47, 0.85],
        [y - 6, 27, 29, 0.1],
      ])
    }
    muscle(torso, 'Core', [
      [111.5, 3, 22, 0.1],
      [109, 1.5, 24, 1.35],
      [102, 1.5, 20, 0.9],
      [94, 5, 9, 0.1],
    ])
    muscle(torso, 'Core', [
      [118, 58, 60, 0.1],
      [113, 32, 75, 0.85],
      [108, 27, 79, 1.1],
      [104, 23, 57, 0.8],
      [98, 18, 19, 0.1],
    ])
    muscle(torso, 'Back', [
      [158, 111, 153, 0.1],
      [153, 71, 175, 1.3],
      [148, 52, 178, 1.5],
      [146, 80, 178, 1.55],
      [142, 113, 178, 1.8],
      [133, 153, 178, 1.2],
      [125, 176, 178, 0.1],
    ])
    muscle(torso, 'Back', [
      [144, 95, 98, 0.1],
      [139, 85, 131, 1.25],
      [134, 72, 147, 1.65],
      [130, 92, 150, 1.2],
      [128, 135, 136, 0.1],
    ])
    muscle(torso, 'Back', [
      [136, 72, 75, 0.1],
      [131, 62, 87, 0.95],
      [127, 62, 164, 1.9],
      [122, 60, 163, 2],
      [114, 78, 155, 1.35],
      [105, 117, 129, 0.1],
    ])
    muscle(torso, 'Back', [
      [128, 166, 170, 0.1],
      [121, 165, 178, 1],
      [110, 149, 178, 1.5],
      [104, 134, 177, 0.85],
      [98, 166, 169, 0.1],
    ])
    muscle(arm, 'Shoulders', [
      [148.5, -12, 203, 0.2],
      [144, -44, 230, 1.4],
      [139, -29, 216, 1.9],
      [134, 13, 175, 1.55],
      [128, 78, 86, 0.1],
    ])
    muscle(arm, 'Biceps', [
      [137, -34, -22, 0.1],
      [131, -58, 41, 1.2],
      [125, -64, 55, 1.65],
      [120, -49, 39, 1.4],
      [114, -15, 8, 0.1],
    ])
    muscle(arm, 'Triceps', [
      [138, 218, 223, 0.1],
      [131, 129, 247, 1.2],
      [126, 61, 242, 1.4],
      [122, 56, 222, 1.3],
      [116, 92, 198, 0.8],
      [113, 150, 154, 0.1],
    ])
    muscle(arm, 'Forearms', [
      [119, 62, 74, 0.1],
      [114, 20, 109, 0.95],
      [107, -23, 117, 1.65],
      [100, -16, 105, 1.1],
      [88, 52, 68, 0.1],
    ])
    muscle(arm, 'Forearms', [
      [114, -81, -63, 0.1],
      [110, -107, -16, 1.1],
      [105, -112, -32, 1.15],
      [97, -76, -12, 0.65],
      [87, -21, -17, 0.1],
    ])
    muscle(arm, 'Forearms', [
      [113, 131, 138, 0.1],
      [107, 124, 226, 0.9],
      [102, 124, 240, 1.1],
      [92, 139, 210, 0.55],
      [87, 159, 170, 0.1],
    ])
    muscle(torso, 'Glutes', [
      [105, 106, 121, 0.1],
      [101, 82, 149, 1.4],
      [96, 78, 178, 2.6],
      [90, 68, 179, 2.8],
      [87, 89, 171, 1.65],
      [86, 107, 129, 0.1],
    ])
    muscle(leg, 'Quads', [
      [97, 22, 31, 0.1],
      [90, -11, 42, 1.3],
      [81, -21, 30, 1.75],
      [69, -24, 17, 1.4],
      [56, -6, 0, 0.1],
    ])
    muscle(leg, 'Quads', [
      [95, 65, 71, 0.1],
      [87, 44, 99, 1.1],
      [79, 35, 98, 1.6],
      [69, 20, 81, 1.6],
      [62, 11, 56, 1.35],
      [55, 7, 12, 0.1],
    ])
    muscle(leg, 'Quads', [
      [95, -14, 0, 0.1],
      [87, -72, -20, 0.85],
      [74, -83, -28, 1.1],
      [64, -70, -23, 1.5],
      [57, -56, -14, 1.3],
      [53, -32, -25, 0.1],
    ])
    muscle(leg, 'Hamstrings', [
      [90, 130, 140, 0.1],
      [84, 107, 178, 1.1],
      [73, 93, 171, 1.6],
      [63, 100, 156, 1.3],
      [51, 124, 131, 0.1],
    ])
    muscle(leg, 'Hamstrings', [
      [88, 186, 208, 0.1],
      [81, 182, 234, 1.15],
      [73, 175, 256, 1.5],
      [63, 180, 245, 1.1],
      [51, 222, 229, 0.1],
    ])
    muscle(leg, 'Calves', [
      [48, 163, 178, 0.1],
      [42, 91, 178, 1],
      [36, 76, 175, 1.7],
      [30, 102, 157, 1.1],
      [18, 137, 147, 0.1],
    ])
    muscle(leg, 'Calves', [
      [48, 188, 195, 0.1],
      [42, 182, 243, 1.25],
      [36, 179, 268, 1.8],
      [30, 172, 249, 1.2],
      [18, 170, 179, 0.1],
    ])
    muscle(leg, 'Calves', [
      [48, 33, 39, 0.1],
      [41, 7, 74, 0.75],
      [30, 2, 77, 1],
      [12, 12, 25, 0.1],
    ])
  }
  return shapes
}
