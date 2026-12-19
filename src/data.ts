import { z } from 'zod'
import { isPreferences, resolveConfig } from './preferences'
import type { Data, Routine, Workout, WorkoutExercise, LoggedSet } from './types'
import { uid } from './context'
import { exercises, getExercise } from './exercises'
import { previousSets } from './workoutModel'

export const storageKey = 'gainki.v1'
export function plannedSet(weight = 0, reps = 10): LoggedSet {
  return { id: uid(), weight, reps, done: false }
}
export function planExercise(exerciseId: string, weight = 0, reps = 10, count = 3): WorkoutExercise {
  return {
    id: uid(),
    exerciseId,
    notes: '',
    sets: Array.from({ length: count }, () => plannedSet(weight, reps)),
  }
}

type Template = [string, number, number]
function routine(id: string, name: string, minutes: number, art: string, items: Template[]): Routine {
  return { id, name, minutes, art, exercises: items.map((item) => planExercise(...item)) }
}

export function initialData(now = new Date()): Data {
  const routines = [
    routine('push', 'Push Day', 45, '0', [
      ['bench-press', 60, 8],
      ['incline-dumbbell-press', 20, 10],
      ['overhead-press', 30, 8],
      ['lateral-raise', 8, 12],
      ['chest-fly', 12, 12],
      ['triceps-pushdown', 20, 12],
    ]),
    routine('pull', 'Pull Day', 50, '1', [
      ['deadlift', 85, 5],
      ['pull-up', 0, 8],
      ['barbell-row', 50, 10],
      ['face-pull', 15, 12],
      ['biceps-curl', 12, 10],
      ['hammer-curl', 10, 10],
    ]),
    routine('legs', 'Leg Day', 55, '2', [
      ['squat', 70, 8],
      ['leg-press', 100, 10],
      ['romanian-deadlift', 50, 8],
      ['leg-extension', 35, 12],
      ['leg-curl', 30, 12],
      ['calf-raise', 30, 15],
      ['lunges', 10, 10],
    ]),
  ]
  const history: Workout[] = [1, 3, 4, 6, 8, 10, 12, 15, 17, 18, 20, 23, 26, 28, 30, 32, 34, 36, 39, 41].map(
    (days, i) => {
      const date = new Date(now)
      date.setDate(now.getDate() - days)
      date.setHours(i % 2 ? 7 : 17, (i * 17 + 10) % 60, 0, 0)
      const r = routines[2 - (i % 3)]
      return {
        id: uid(),
        name: r.name,
        routineId: r.id,
        startedAt: date.getTime(),
        duration: (r.minutes + [0, 2, -3, 3, -4][i % 5]) * 60,
        notes: '',
        sample: true,
        exercises: r.exercises.map((e) => ({
          ...e,
          id: uid(),
          sets: e.sets.map((s, j) => ({
            ...s,
            id: uid(),
            done: true,
            weight: s.weight > 15 ? Math.max(s.weight - 2.5 * Math.floor(i / 4), 5) : s.weight,
            reps: Math.max(s.reps - ((i + j) % 3 === 1 ? 1 : 0), 1),
          })),
        })),
      }
    },
  )
  return {
    prefs: {},
    active: null,
    routines,
    history,
    user: { name: 'Kai Tanaka', goal: 5 },
    todayId: 'push',
  }
}

export function prepareExercise(
  data: Data,
  w: Workout,
  exerciseId: string,
  plan?: WorkoutExercise,
): WorkoutExercise {
  const type = getExercise(exerciseId).type
  const { prefill } = resolveConfig(data.prefs, 'card', {
    type,
    exerciseId,
    routineId: w.routineId,
    workoutId: w.id,
  })
  const previous = previousSets(data.history, exerciseId)
  const sets = plan?.sets.length ? plan.sets : [previous[0] ?? plannedSet(0, 0)]
  return {
    id: uid(),
    exerciseId,
    notes: plan?.notes ?? '',
    sets: sets.map((s, index) => {
      const source = prefill === 'previous' ? (previous[index] ?? previous.at(-1) ?? s) : s
      return {
        id: uid(),
        done: false,
        targetWeight: s.weight,
        targetReps: s.reps,
        weight: prefill === 'blank' ? 0 : source.weight,
        reps: prefill === 'blank' ? 0 : source.reps,
      }
    }),
  }
}
export function begin(data: Data, from?: Workout | Routine | string[]): Workout {
  const plan = Array.isArray(from) ? undefined : from
  const w: Workout = {
    id: uid(),
    name: plan?.name || 'Quick workout',
    notes: '',
    startedAt: Date.now(),
    duration: 0,
    routineId: plan && ('minutes' in plan ? plan.id : plan.routineId),
    exercises: [],
  }
  w.exercises = Array.isArray(from)
    ? from.map((id) => prepareExercise(data, w, id))
    : (plan?.exercises.map((e) => prepareExercise(data, w, e.exerciseId, e)) ?? [])
  return w
}

// Validate every nested record before replacing the user's local data.
const id = z.string().min(1)
const uniqueIds = (rows: { id: string }[]) => new Set(rows.map((r) => r.id)).size === rows.length
const number = z.number().nonnegative()
const set = z.object({
  id,
  weight: number,
  reps: number,
  rpe: number.optional(),
  done: z.boolean(),
  targetWeight: number.optional(),
  targetReps: number.optional(),
})
const exercise = z.object({
  id,
  exerciseId: id.refine((key) => exercises.some((e) => e.id === key)),
  notes: z.string(),
  sets: z.array(set).refine(uniqueIds),
  collapsed: z.boolean().optional(),
})
const workout = z.object({
  id,
  name: z.string(),
  routineId: id.optional(),
  startedAt: number.max(8.64e15),
  duration: number,
  notes: z.string(),
  exercises: z.array(exercise).refine(uniqueIds),
  currentId: id.optional(),
  setId: id.optional(),
  sample: z.boolean().optional(),
  rest: z
    .object({ end: number, total: number, paused: number.optional(), exerciseId: id.optional() })
    .optional(),
})
const schema = z.object({
  prefs: z.custom<Data['prefs']>(isPreferences),
  active: workout.nullable(),
  history: z.array(workout).refine(uniqueIds),
  user: z.object({ name: id.max(36), goal: z.number().int().min(1).max(7) }),
  todayId: z.string(),
  routines: z
    .array(
      z.object({
        id,
        name: id,
        minutes: number,
        art: z.enum(['0', '1', '2', '3']),
        exercises: z.array(exercise).min(1).refine(uniqueIds),
      }),
    )
    .refine(uniqueIds),
})
export function readData(raw: string): Data {
  const data = schema.parse(JSON.parse(raw))
  // Reloading during the completion dialog also ends that workout's temporary settings.
  for (const key of Object.keys(data.prefs)) {
    if (key.startsWith('workout:') && key !== 'workout:' + data.active?.id) delete data.prefs[key]
  }
  return data
}
export function exportData(data: Data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'gainki-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
