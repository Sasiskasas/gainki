import type { LoggedSet, Workout, WorkoutExercise } from './types'
import type { Config } from './preferences'

type Rest = NonNullable<Workout['rest']>

export function clock(seconds: number) {
  const part = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0')
  return (
    (seconds >= 3600 ? part(seconds / 3600) + ':' : '') + part((seconds / 60) % 60) + ':' + part(seconds % 60)
  )
}

export function remaining(rest: Rest, now = Date.now()) {
  return Math.max(0, rest.paused ?? Math.ceil((rest.end - now) / 1000))
}

export function adjustRest(rest: Rest, seconds: number, now = Date.now()): Rest | undefined {
  const left = remaining(rest, now) + seconds
  if (left <= 0) return
  const total = Math.max(left, rest.total + seconds)
  if (rest.paused !== undefined) return { ...rest, paused: left, total }
  return { ...rest, end: now + left * 1000, total }
}

export function formatSet(set?: Partial<LoggedSet>) {
  if (!set) return '—'
  if (set.weight && set.reps) return set.weight + ' kg × ' + set.reps
  if (set.weight) return set.weight + ' kg'
  return set.reps ? set.reps + (set.reps === 1 ? ' rep' : ' reps') : '—'
}

export function previousSets(history: Workout[], exerciseId: string, samples = false): LoggedSet[] {
  for (const workout of history) {
    if (Boolean(workout.sample) !== samples) continue
    const sets = workout.exercises
      .find((exercise) => exercise.exerciseId === exerciseId)
      ?.sets.filter((set) => set.done)
    if (sets?.length) return sets
  }
  return []
}

export function newSet(
  id: string,
  exercise: WorkoutExercise,
  previous: LoggedSet[],
  prefill: Config['prefill'],
): LoggedSet {
  const last = exercise.sets.at(-1)
  const prior = previous[exercise.sets.length] ?? previous.at(-1)
  const plan = { weight: last?.targetWeight ?? last?.weight, reps: last?.targetReps ?? last?.reps }
  const values = prefill === 'blank' ? undefined : prefill === 'previous' ? (prior ?? plan) : plan
  return {
    id,
    done: false,
    weight: values?.weight ?? 0,
    reps: values?.reps ?? 0,
    targetWeight: plan.weight ?? prior?.weight,
    targetReps: plan.reps ?? prior?.reps,
  }
}

export function activePosition(workout: Workout) {
  const exercise =
    workout.exercises.find((e) => e.id === workout.currentId) ??
    workout.exercises.find((e) => e.sets.some((s) => !s.done)) ??
    workout.exercises[0]
  const set =
    exercise?.sets.find((s) => s.id === workout.setId) ??
    exercise?.sets.find((s) => !s.done) ??
    exercise?.sets.at(-1)
  return { exercise, set }
}

/** Find remaining work in the current exercise first, then wrap around the workout. */
export function nextPosition(workout: Workout, exercise: WorkoutExercise, setId?: string) {
  const index = workout.exercises.indexOf(exercise)
  const queue = [...workout.exercises.slice(index), ...workout.exercises.slice(0, index)]
  for (const candidate of queue) {
    const set = candidate.sets.find((s) => !s.done && s.id !== setId)
    if (set) return { exercise: candidate, set }
  }
}

export function toggleSet(
  workout: Workout,
  exercise: WorkoutExercise,
  set: LoggedSet,
  card: Pick<Config, 'collapse' | 'advance'>,
  timer: Pick<Config, 'autoRest' | 'seconds'>,
  now = Date.now(),
): Workout {
  const next = nextPosition(workout, exercise, set.id)
  const finishedExercise = !set.done && next?.exercise !== exercise
  const move = !set.done && next && (next.exercise === exercise || card.advance)
  const selected = move && next ? next.exercise : exercise
  const rest =
    set.done || !next
      ? undefined
      : timer.autoRest
        ? { end: now + timer.seconds * 1000, total: timer.seconds, exerciseId: exercise.exerciseId }
        : workout.rest
  return {
    ...workout,
    currentId: selected.id,
    setId: move && next ? next.set.id : set.id,
    rest,
    exercises: workout.exercises.map((e) =>
      e === exercise
        ? {
            ...e,
            collapsed: finishedExercise && card.collapse,
            sets: e.sets.map((s) => (s.id === set.id ? { ...set, done: !set.done } : s)),
          }
        : e === selected
          ? { ...e, collapsed: false }
          : e,
    ),
  }
}

export function completedWorkout(w: Workout, now = Date.now()): Workout {
  return {
    id: w.id,
    name: w.name,
    notes: w.notes,
    routineId: w.routineId,
    startedAt: w.startedAt,
    duration: Math.max(1, Math.floor((now - w.startedAt) / 1000)),
    exercises: w.exercises
      .map(({ id, exerciseId, notes, sets }) => ({
        id,
        exerciseId,
        notes,
        sets: sets.filter((s) => s.done).map((s) => ({ ...s })),
      }))
      .filter((e) => e.sets.length),
  }
}

export function records(workout: Workout, history: Workout[]) {
  const result = []
  for (const exercise of workout.exercises) {
    const previous = history
      .filter((w) => !w.sample && w.id !== workout.id && w.startedAt < workout.startedAt)
      .flatMap((w) =>
        w.exercises
          .filter((e) => e.exerciseId === exercise.exerciseId)
          .flatMap((e) => e.sets.filter((s) => s.done)),
      )
    if (!previous.length) continue
    const weight = exercise.sets.some((s) => s.weight > 0)
    const metric = (s: LoggedSet) => (weight ? s.weight : s.reps)
    const max = Math.max(...exercise.sets.map(metric))
    if (max > Math.max(...previous.map(metric)))
      result.push({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        value: max + (weight ? ' kg' : ' reps'),
      })
  }
  return result
}
