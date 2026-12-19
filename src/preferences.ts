export type Section =
  'home' | 'workout' | 'card' | 'timer' | 'summary' | 'progress' | 'detail' | 'discover' | 'history' | 'nav'
export type Scope = { type?: string; exerciseId?: string; routineId?: string; workoutId?: string }
export type BasePreset = 'compact' | 'standard' | 'advanced'
export type Preset = BasePreset | 'custom'
export type Density = 'compact' | 'standard' | 'spacious'
interface Options {
  weekStarts: 'mon' | 'sun'
  mode: 'overview' | 'focus'
  haptics: boolean
  wake: boolean
  completion: 'tap' | 'double' | 'hold'
  input: 'keyboard' | 'stepper' | 'both'
  prefill: 'routine' | 'previous' | 'blank'
  increment: number
  collapse: boolean
  advance: boolean
  autoRest: boolean
  seconds: number
  detail: 'brief' | 'full'
  period: 'week' | 'month' | 'year'
  expanded: boolean
  view: 'library' | 'anatomy' | 'equipment'
  navLabels: boolean
}
export type Config = Options & {
  preset: Preset
  density: Density
  visible: Record<string, boolean>
  order: string[]
}
export type Option = keyof Options
type Value = Options[Option]
export type Patch = Partial<Config> & { basePreset?: BasePreset }
export type Preferences = Record<string, Partial<Record<Section, Patch>>>

type Field = { label: string; choices?: [Value, string][]; note?: string }
export const fields: Record<Option, Field> = {
  weekStarts: {
    label: 'Start week on',
    choices: [
      ['mon', 'Monday'],
      ['sun', 'Sunday'],
    ],
  },
  mode: {
    label: 'Workout mode',
    choices: [
      ['overview', 'Overview'],
      ['focus', 'Focus'],
    ],
  },
  haptics: { label: 'Haptic feedback', note: 'On supported devices' },
  wake: { label: 'Keep screen awake', note: 'On supported devices' },
  completion: {
    label: 'Complete a set',
    choices: [
      ['tap', 'Tap'],
      ['double', 'Double tap'],
      ['hold', 'Press and hold'],
    ],
  },
  input: {
    label: 'Numeric input',
    choices: [
      ['both', 'Keyboard and buttons'],
      ['keyboard', 'Keyboard'],
      ['stepper', 'Plus and minus buttons'],
    ],
  },
  prefill: {
    label: 'Prefill new sets',
    choices: [
      ['routine', 'Routine targets'],
      ['previous', 'Previous performance'],
      ['blank', 'Leave blank'],
    ],
  },
  increment: {
    label: 'Weight increment',
    choices: [0.25, 0.5, 1, 1.25, 2, 2.5, 5, 10].map((n) => [n, n + ' kg']),
  },
  collapse: { label: 'Collapse completed exercises' },
  advance: { label: 'Go to next exercise automatically' },
  autoRest: { label: 'Start rest after each set' },
  seconds: {
    label: 'Rest duration',
    choices: [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300, 360, 600].map((n) => [
      n,
      (n >= 60 ? Math.floor(n / 60) + ' min ' : '') + (n % 60 ? (n % 60) + ' sec' : ''),
    ]),
  },
  detail: {
    label: 'Summary detail',
    choices: [
      ['brief', 'Brief'],
      ['full', 'Full'],
    ],
  },
  period: {
    label: 'Initial time range',
    choices: [
      ['week', 'Week'],
      ['month', 'Month'],
      ['year', 'Year'],
    ],
  },
  expanded: { label: 'Expand details by default' },
  view: {
    label: 'Open Discover in',
    choices: [
      ['library', 'Exercise library'],
      ['equipment', 'Equipment'],
      ['anatomy', '3D anatomy'],
    ],
  },
  navLabels: { label: 'Show destination names' },
}

type Definition = {
  label: string
  components: Record<string, string>
  options: Option[]
  compact?: string[]
  standard?: string[]
  compactValues?: Partial<Options>
  advancedValues?: Partial<Options>
}
export const sections: Record<Section, Definition> = {
  home: {
    label: 'Home dashboard',
    components: {
      hero: 'Today’s workout',
      week: 'Weekly activity',
      routines: 'Routines',
      recent: 'Recent workouts',
    },
    options: ['weekStarts'],
    compact: ['recent'],
  },
  workout: {
    label: 'Workout tracking',
    components: { stats: 'Workout stats', progress: 'Progress', notes: 'Workout notes', timer: 'Rest timer' },
    options: ['mode', 'haptics', 'wake'],
    compact: ['stats', 'notes'],
    standard: ['notes'],
    advancedValues: { mode: 'focus' },
  },
  card: {
    label: 'Exercise cards',
    components: {
      previous: 'Previous performance',
      weight: 'Weight',
      reps: 'Reps',
      rpe: 'Effort (RPE)',
      notes: 'Exercise notes',
      progression: 'Progression tips',
    },
    options: ['completion', 'input', 'prefill', 'increment', 'collapse', 'advance'],
    compact: ['previous', 'rpe', 'notes', 'progression'],
    standard: ['rpe', 'notes'],
    compactValues: { input: 'keyboard', collapse: true },
    advancedValues: { prefill: 'previous' },
  },
  timer: {
    label: 'Rest timers',
    components: { progress: 'Countdown progress', controls: 'Time adjustments', next: 'Next set' },
    options: ['autoRest', 'seconds'],
    compact: ['progress', 'next'],
  },
  summary: {
    label: 'Completion summary',
    components: {
      stats: 'Workout stats',
      records: 'Personal records',
      sets: 'Set breakdown',
      notes: 'Workout notes',
    },
    options: ['detail'],
    compact: ['sets', 'notes'],
    compactValues: { detail: 'brief' },
  },
  discover: {
    label: 'Discover',
    components: { search: 'Search', filters: 'Filters', results: 'Exercises' },
    options: ['view', 'expanded'],
    compact: ['filters'],
    advancedValues: { expanded: true },
  },
  detail: {
    label: 'Exercise details',
    components: {
      targets: 'Muscles and equipment',
      instructions: 'Instructions',
      records: 'Personal records',
      history: 'Previous sessions',
    },
    options: ['expanded'],
    compact: ['records', 'history'],
    advancedValues: { expanded: true },
  },
  progress: {
    label: 'Progress analytics',
    components: {
      stats: 'Training stats',
      trend: 'Training trend',
      muscles: 'Muscle coverage',
      records: 'Personal records',
    },
    options: ['period'],
    compact: ['muscles', 'records'],
    advancedValues: { period: 'year' },
  },
  history: {
    label: 'Workout history',
    components: { stats: 'Workout stats', sessions: 'Sessions', calendar: 'Calendar' },
    options: ['expanded'],
    compact: ['calendar'],
    advancedValues: { expanded: true },
  },
  nav: {
    label: 'Navigation',
    components: {
      home: 'Home',
      workout: 'Workout',
      discover: 'Discover',
      progress: 'Progress',
      history: 'History',
      routines: 'Routines',
    },
    options: ['navLabels'],
    compact: ['routines', 'progress', 'history'],
    standard: ['routines'],
    compactValues: { navLabels: false },
  },
}
const defaultOptions: Options = {
  weekStarts: 'mon',
  mode: 'overview',
  haptics: false,
  wake: false,
  completion: 'tap',
  input: 'both',
  prefill: 'routine',
  increment: 2.5,
  collapse: false,
  advance: true,
  autoRest: true,
  seconds: 90,
  detail: 'full',
  period: 'month',
  expanded: false,
  view: 'library',
  navLabels: true,
}
const densities = ['compact', 'standard', 'spacious']
export function presetConfig(section: Section, preset: BasePreset): Config {
  const definition = sections[section]
  const order = Object.keys(definition.components)
  const hidden =
    preset === 'compact'
      ? definition.compact
      : preset === 'standard' || section === 'nav'
        ? definition.standard
        : []
  const values =
    preset === 'compact' ? definition.compactValues : preset === 'advanced' ? definition.advancedValues : {}
  return {
    ...defaultOptions,
    ...values,
    preset,
    density: preset === 'advanced' ? 'spacious' : preset,
    visible: Object.fromEntries(order.map((id) => [id, !hidden?.includes(id)])),
    order,
  }
}

// A patch belongs to exactly one scope and one section. Missing entries, including
// individual visibility flags, continue to follow their parent at read time.
export function layers(scope: Scope = {}) {
  const keys = ['global']
  if (scope.type) keys.push('type:' + scope.type)
  if (scope.exerciseId) keys.push('exercise:' + scope.exerciseId)
  if (scope.routineId) keys.push('routine:' + scope.routineId)
  if (scope.workoutId) keys.push('workout:' + scope.workoutId)
  return keys
}
export function resolveConfig(prefs: Preferences, section: Section, scope?: Scope): Config {
  const result = presetConfig(section, 'standard')
  for (const key of layers(scope)) {
    const patch = prefs[key]?.[section]
    if (!patch) continue
    const { visible, order, preset, basePreset: _, ...values } = patch
    Object.assign(result, values)
    if (order) result.order = order.slice()
    if (visible) Object.assign(result.visible, visible)
    result.preset = preset ?? 'custom'
  }
  return result
}
export function resetTarget(prefs: Preferences, section: Section, scope: Scope): BasePreset {
  let base: BasePreset = 'standard'
  for (const key of layers(scope)) base = prefs[key]?.[section]?.basePreset ?? base
  return base
}
function replace(prefs: Preferences, layer: string, section: Section, value?: Patch): Preferences {
  const result = { ...prefs }
  const group = { ...result[layer] }
  if (value) group[section] = value
  else delete group[section]
  if (Object.keys(group).length) result[layer] = group
  else delete result[layer]
  return result
}
export function clearSection(prefs: Preferences, layer: string, section: Section) {
  return replace(prefs, layer, section)
}
export function clearWorkout(prefs: Preferences, workoutId: string): Preferences {
  const result = { ...prefs }
  delete result['workout:' + workoutId]
  return result
}
export function selectPreset(
  prefs: Preferences,
  layer: string,
  section: Section,
  preset: Preset,
): Preferences {
  if (preset === 'custom') return replace(prefs, layer, section, { ...prefs[layer]?.[section], preset })
  const config = presetConfig(section, preset)
  const { density, order, visible } = config
  const options = Object.fromEntries(sections[section].options.map((k) => [k, config[k]]))
  return replace(prefs, layer, section, { preset, basePreset: preset, density, order, visible, ...options })
}

export type Setting = Option | 'density' | 'order' | `visible.${string}`
export function overrideSetting(
  prefs: Preferences,
  layer: string,
  section: Section,
  key: Setting,
  value: Value | Density | string[] | undefined,
): Preferences {
  const patch: Patch = { ...prefs[layer]?.[section], preset: 'custom' }
  if (key.startsWith('visible.')) {
    const name = key.slice('visible.'.length)
    const visible = { ...patch.visible }
    if (value === undefined) delete visible[name]
    else visible[name] = Boolean(value)
    if (Object.keys(visible).length) patch.visible = visible
    else delete patch.visible
  } else if (value === undefined) Reflect.deleteProperty(patch, key)
  else Object.assign(patch, { [key]: value })
  const empty = Object.keys(patch).every((k) => k === 'basePreset' || k === 'preset')
  return replace(prefs, layer, section, empty ? undefined : patch)
}

export function validNav(config: Config) {
  const count = config.order.filter((id) => config.visible[id]).length
  return count >= 3 && count <= 5
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function validPatch(section: Section, patch: Record<string, unknown>) {
  const definition = sections[section]
  const keys = Object.keys(definition.components)
  const presets = ['compact', 'standard', 'advanced']
  return Object.entries(patch).every(([key, v]) => {
    if (key === 'preset') return v === 'custom' || presets.some((p) => p === v)
    if (key === 'basePreset') return presets.some((p) => p === v)
    if (key === 'density') return densities.some((d) => d === v)
    if (key === 'order')
      return Array.isArray(v) && v.length === keys.length && keys.every((k) => v.includes(k))
    if (key === 'visible')
      return record(v) && Object.entries(v).every(([k, b]) => keys.includes(k) && typeof b === 'boolean')
    const option = key as Option
    if (!definition.options.includes(option)) return false
    const choices = fields[option].choices
    return choices ? choices.some(([choice]) => v === choice) : typeof v === 'boolean'
  })
}
export function isPreferences(data: unknown): data is Preferences {
  if (!record(data)) return false
  for (const [key, group] of Object.entries(data)) {
    if (key !== 'global' && !/^(type|exercise|routine|workout):.+$/.test(key)) return false
    if (!record(group)) return false
    for (const [section, patch] of Object.entries(group)) {
      if (!Object.hasOwn(sections, section) || !record(patch) || !validPatch(section as Section, patch))
        return false
      if (section === 'nav' && key !== 'global') return false
    }
  }
  return validNav(resolveConfig(data as Preferences, 'nav'))
}
