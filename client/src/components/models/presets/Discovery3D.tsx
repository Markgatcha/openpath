import * as THREE from 'three'
import { findLabModel } from '../catalog'
import { disposeObject, PALETTE, type ModelDefinition, type Params, type SliderParam } from '../engine'
import { ModelViewer } from '../ModelViewer'

const { cyan, violet, amber, emerald, slate, white, rose } = PALETTE
const radians = THREE.MathUtils.degToRad

function slider(id: string, label: string, initial: number, min: number, max: number, unit = '', step = 1): SliderParam {
  return { kind: 'slider', id, label, initial, min, max, unit, step }
}

function number(value: number) {
  return String(Number(value.toFixed(3)))
}

type Experiment = Pick<ModelDefinition, 'id' | 'params' | 'camera'> & {
  measure: NonNullable<ModelDefinition['measure']>
  draw: (group: THREE.Group, params: Params) => void
}

// These scenes only change when a control changes. Keep the camera stable when rebuilding.
function experiment({ id, params, camera, measure, draw }: Experiment): ModelDefinition {
  const entry = findLabModel(id)!
  return {
    id, title: entry.title, subtitle: entry.blurb, params, camera, measure,
    staticScene: true,
    build({ scene }) {
      const group = new THREE.Group()
      scene.add(group)
      let previous: Params | undefined
      return {
        hotspots: [],
        update(current) {
          if (current === previous) return
          previous = current
          disposeObject(group)
          group.clear()
          draw(group, current)
        },
      }
    },
  }
}

function solid(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }))
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function bar(group: THREE.Object3D, width: number, height: number, depth: number, color: number, x: number, y: number) {
  return solid(group, new THREE.BoxGeometry(width, height, depth), color, x, y)
}

const wheel = experiment({
  id: 'share-wheel',
  camera: [0, 4, 8],
  params: [
    slider('parts', 'Equal pieces', 4, 2, 12),
    { ...slider('taken', 'Pieces picked', 1, 0, 12), maxFrom: 'parts' },
    { kind: 'toggle', id: 'split', label: 'Split each in two', initial: false },
  ],
  measure({ parts, taken, split }) {
    const factor = split + 1
    return [
      { label: 'Fraction', value: `${taken * factor}/${parts * factor}` },
      { label: 'Pieces left', value: String((parts - taken) * factor) },
      { label: 'Before splitting', value: `${taken}/${parts}` },
      { label: 'Compared with half', value: taken * 2 === parts ? 'Equal' : taken * 2 > parts ? 'More' : 'Less' },
    ]
  },
  draw(group, { parts, taken, split }) {
    const count = parts * (split + 1)
    const arc = 2 * Math.PI / count
    for (let index = 0; index < count; index++) {
      const start = Math.PI / 2 + index * arc
      const slice = new THREE.Shape()
      slice.moveTo(0, 0)
      slice.lineTo(2.85 * Math.cos(start), 2.85 * Math.sin(start))
      slice.absarc(0, 0, 2.85, start, start + arc, false)
      slice.closePath()
      const raised = index < taken * (split + 1)
      const middle = start + arc / 2
      const geometry = new THREE.ExtrudeGeometry(slice, { depth: 0.45, bevelEnabled: false, curveSegments: 24 })
      solid(group, geometry, raised ? amber : violet, 0.1 * Math.cos(middle), 0.1 * Math.sin(middle), raised ? 0.35 : -0.4)
    }
  },
})

const yard = experiment({
  id: 'cube-yard',
  camera: [8, 7, 10],
  params: [slider('width', 'Width', 4, 1, 6), slider('depth', 'Depth', 3, 1, 6), slider('layers', 'Layers', 2, 1, 6)],
  measure({ width, depth, layers }) {
    const base = width * depth
    return [
      { label: 'Blocks per layer', value: String(base) },
      { label: 'Volume', value: `${base * layers} cubes` },
      { label: 'Surface area', value: `${2 * (base + layers * (width + depth))} squares` },
      { label: 'Wall areas', value: `${width * layers} and ${depth * layers} (two each)` },
    ]
  },
  draw(group, { width, depth, layers }) {
    const blocks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.94, 0.94, 0.94),
      new THREE.MeshStandardMaterial(),
      width * depth * layers,
    )
    const matrix = new THREE.Matrix4()
    const colors = [cyan, violet, amber].map((color) => new THREE.Color(color))
    let index = 0
    for (let layer = 0; layer < layers; layer++) {
      for (let row = 0; row < depth; row++) {
        for (let col = 0; col < width; col++) {
          blocks.setMatrixAt(index, matrix.makeTranslation(col - (width - 1) / 2, layer - (layers - 1) / 2, row - (depth - 1) / 2))
          blocks.setColorAt(index, colors[layer % colors.length])
          index++
        }
      }
    }
    group.add(blocks)
    group.scale.setScalar(Math.min(2, 6 / Math.max(width, depth, layers)))
  },
})

const balance = experiment({
  id: 'balance-beam',
  camera: [0, 4, 18],
  params: [
    slider('left', 'Left weight', 4, 1, 6), slider('reach', 'Left distance', 2, 1, 6),
    slider('right', 'Right weight', 2, 1, 6), slider('arm', 'Right distance', 2, 1, 6),
  ],
  measure({ left, right, reach, arm }) {
    const difference = left * reach - right * arm
    return [
      { label: 'Left score', value: String(left * reach) },
      { label: 'Right score', value: String(right * arm) },
      { label: 'Beam', value: difference === 0 ? 'Balanced' : difference > 0 ? 'Left down' : 'Right down' },
    ]
  },
  draw(group, { left, right, reach, arm }) {
    solid(group, new THREE.ConeGeometry(1.5, 2.6, 32), violet, 0, -1.3)
    const beam = new THREE.Group()
    group.add(beam)
    beam.rotation.z = Math.sign(left * reach - right * arm) * 0.2
    bar(beam, 13.4, 0.3, 1.3, slate, 0, 0)
    for (let tick = -6; tick <= 6; tick++) bar(beam, 0.055, 0.32, 1.32, white, tick, 0)
    for (let i = 0; i < left; i++) bar(beam, 0.88, 0.4, 1, cyan, -reach, 0.38 + i * 0.45)
    for (let i = 0; i < right; i++) bar(beam, 0.88, 0.4, 1, amber, arm, 0.38 + i * 0.45)
  },
})

const wave = experiment({
  id: 'wave-string',
  camera: [0, 2, 17],
  params: [
    slider('amplitude', 'Amplitude', 1, 1, 4, ' cm'),
    slider('wavelength', 'Wavelength', 4, 1, 6, ' m'),
    slider('frequency', 'Frequency', 1, 1, 8, ' Hz'),
  ],
  measure({ amplitude, wavelength, frequency }) {
    return [
      { label: 'Peak to trough', value: `${2 * amplitude} cm` },
      { label: 'Cycles in 12 m', value: number(12 / wavelength) },
      { label: 'Energy index¹', value: String(amplitude ** 2) },
      { label: 'Period', value: `${number(1 / frequency)} s` },
      { label: 'Speed', value: `${frequency * wavelength} m/s` },
      { label: '¹ Relative to', value: '1 cm at same settings' },
    ]
  },
  draw(group, { amplitude, wavelength }) {
    bar(group, 12, 0.045, 0.045, slate, 0, 0)
    const points = Array.from({ length: 241 }, (_, i) => {
      const x = i / 20
      const y = amplitude * Math.sin(2 * Math.PI * x / wavelength)
      return new THREE.Vector3(x - 6, y, 0)
    })
    const path = new THREE.CatmullRomCurve3(points)
    solid(group, new THREE.TubeGeometry(path, 360, 0.085, 8), cyan, 0, 0)
    for (let x = wavelength / 4; x <= 12; x += wavelength) {
      solid(group, new THREE.SphereGeometry(0.16), amber, x - 6, amplitude)
    }
  },
})

const sun = experiment({
  id: 'sun-shadow',
  camera: [0, 3, 14],
  params: [slider('height', 'Height', 2, 1, 6, ' m'), slider('angle', 'Sun angle', 45, 15, 75, '°', 5)],
  measure({ height, angle }) {
    const tangent = Math.tan(radians(angle))
    return [
      { label: 'Shadow', value: `${number(height / tangent)} m` },
      { label: 'Shadow per metre', value: `${number(1 / tangent)} m` },
      { label: 'Height / shadow', value: number(tangent) },
    ]
  },
  draw(group, { height, angle }) {
    const shadow = height / Math.tan(radians(angle))
    const left = -shadow / 2
    const bottom = -height / 2
    bar(group, shadow + 2, 0.15, 2, emerald, 0, bottom - 0.08)
    bar(group, shadow, 0.04, 0.35, 0x172554, 0, bottom)
    solid(group, new THREE.CylinderGeometry(0.09, 0.09, height), white, left, 0)
    const ray = bar(group, Math.hypot(height, shadow), 0.055, 0.055, amber, 0, 0)
    ray.rotation.z = -radians(angle)
    solid(group, new THREE.SphereGeometry(0.32), amber, left - Math.cos(radians(angle)), -bottom + Math.sin(radians(angle)))
    group.scale.setScalar(9 / (Math.max(shadow, height) + 2))
  },
})

function components({ a, b, angle }: Params) {
  const projection = b * Math.cos(radians(angle))
  return { east: a + projection, north: b * Math.sin(radians(angle)), projection }
}

const vectors = experiment({
  id: 'vector-path',
  camera: [0, 0, 16],
  params: [slider('a', 'Length A', 3, 0, 6), slider('b', 'Length B', 4, 0, 6), slider('angle', 'Direction', 90, 0, 180, '°', 15)],
  measure(params) {
    const { east, north, projection } = components(params)
    return [
      { label: 'East', value: number(east) },
      { label: 'North', value: number(north) },
      { label: 'B along east', value: number(projection) },
      { label: 'Net length', value: number(Math.hypot(east, north)) },
      { label: 'Dot product', value: number(params.a * projection) },
    ]
  },
  draw(group, params) {
    const { east, north } = components(params)
    const origin = new THREE.Vector3()
    const joint = new THREE.Vector3(params.a, 0, 0)
    const end = new THREE.Vector3(east, north, 0)
    function arrow(start: THREE.Vector3, stop: THREE.Vector3, color: number, offset: number) {
      const direction = stop.clone().sub(start)
      const length = direction.length()
      if (length < 0.001) return
      const head = Math.min(length / 3, 0.5)
      const shaft = bar(group, length - head, 0.11, 0.11, color, 0, 0)
      const angle = Math.atan2(direction.y, direction.x)
      shaft.position.copy(start).addScaledVector(direction.normalize(), (length - head) / 2)
      shaft.position.y += offset
      shaft.rotation.z = angle
      const tip = solid(group, new THREE.ConeGeometry(head / 2, head, 24), color, 0, 0)
      tip.position.copy(stop).addScaledVector(direction, -head / 2)
      tip.position.y += offset
      tip.rotation.z = angle - Math.PI / 2
    }
    const aligned = Math.abs(north) < 0.001
    arrow(origin, joint, cyan, aligned ? 0.4 : 0)
    arrow(joint, end, amber, aligned ? -0.4 : 0)
    arrow(origin, end, rose, 0)
    solid(group, new THREE.SphereGeometry(0.14), white, 0, 0)
    group.position.set(-(Math.min(0, east) + Math.max(params.a, east)) / 2, -north / 2, 0)
  },
})

export function ShareWheel() {
  return <ModelViewer model={wheel} />
}

export function CubeYard() {
  return <ModelViewer model={yard} />
}

export function BalanceBeam() {
  return <ModelViewer model={balance} />
}

export function WaveString() {
  return <ModelViewer model={wave} />
}

export function SunShadow() {
  return <ModelViewer model={sun} />
}

export function VectorPath() {
  return <ModelViewer model={vectors} />
}
