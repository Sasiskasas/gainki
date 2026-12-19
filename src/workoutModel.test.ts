import { describe, expect, it } from 'vitest'
import type { LoggedSet, Workout } from './types'
import {
  activePosition,
  adjustRest,
  completedWorkout,
  newSet,
  previousSets,
  records,
  remaining,
  toggleSet,
} from './workoutModel'

function session(): Workout {
  const set = (id: string): LoggedSet => ({
    id,
    weight: 50,
    reps: 8,
    rpe: 7,
    done: false,
    targetWeight: 45,
    targetReps: 10,
  })
  return {
    id: 'test',
    name: 'Test',
    notes: 'Workout notes',
    startedAt: 1000,
    duration: 0,
    exercises: [
      { id: 'one', exerciseId: 'bench-press', notes: 'Exercise notes', sets: [set('1'), set('2')] },
      { id: 'two', exerciseId: 'biceps-curl', notes: '', sets: [set('3')] },
    ],
  }
}

const card = { advance: true, collapse: true }
const timer = { autoRest: true, seconds: 90 }

describe('active workout', () => {
  it('uses the same selected exercise and set in both layouts and restores them after serialization', () => {
    const w = session()
    const first = w.exercises[0]
    const after = toggleSet(w, first, first.sets[0], card, timer, 2000)
    expect(first.sets[0].done).toBe(false)
    expect(after.rest).toMatchObject({ end: 92000, total: 90, exerciseId: 'bench-press' })
    const restored = JSON.parse(JSON.stringify(after)) as Workout
    const { exercise, set } = activePosition(restored)
    expect(set?.id).toBe('2')
    const second = toggleSet(restored, exercise, set!, card, timer, 100000)
    expect(second.exercises[0].collapsed).toBe(true)
    expect(activePosition(second).set?.id).toBe('3')
    const final = toggleSet(second, second.exercises[1], second.exercises[1].sets[0], card, timer)
    expect(final.rest).toBeUndefined()
    const undo = toggleSet(final, final.exercises[0], final.exercises[0].sets[0], card, timer)
    expect(undo.exercises[0].collapsed).toBe(false)
    expect(activePosition(undo).set).toEqual(first.sets[0])
  })

  it('honors manual navigation, collapse and rest choices independently', () => {
    const w = session()
    const first = w.exercises[0]
    first.sets[0].done = true
    const after = toggleSet(
      w,
      first,
      first.sets[1],
      { advance: false, collapse: false },
      { ...timer, autoRest: false },
    )
    expect(after.rest).toBeUndefined()
    expect(after.exercises[0].collapsed).toBe(false)
    expect(activePosition(after).exercise.id).toBe('one')
  })

  it('keeps elapsed time and optional data on completed sets while excluding unfinished sets from history', () => {
    const w = session()
    w.exercises[0].sets[1].done = true
    const saved = completedWorkout(w, 6000)
    expect(saved.duration).toBe(5)
    expect(saved.exercises).toHaveLength(1)
    expect(saved.exercises[0].sets).toEqual([w.exercises[0].sets[1]])
    expect(saved.exercises[0].notes).toBe('Exercise notes')
    expect(saved.notes).toBe('Workout notes')
    expect(previousSets([saved], 'bench-press')).toEqual(saved.exercises[0].sets)
  })

  it('does not overwrite targets when prefilling from history or leaving values empty', () => {
    const e = session().exercises[0]
    const prior = [{ ...e.sets[0], weight: 60, reps: 9, done: true }]
    expect(newSet('new', e, prior, 'previous')).toMatchObject({
      weight: 60,
      reps: 9,
      targetWeight: 45,
      targetReps: 10,
      done: false,
    })
    expect(newSet('new', e, prior, 'blank')).toMatchObject({
      weight: 0,
      reps: 0,
      targetWeight: 45,
      targetReps: 10,
    })
    expect(newSet('new', e, prior, 'routine')).toMatchObject({ weight: 45, reps: 10 })
  })

  it('compares records against earlier sessions even once the new session is in history', () => {
    const w = session()
    w.exercises[0].sets[0].done = true
    const prior = completedWorkout(w, 5000)
    w.id = 'later'
    w.startedAt = 6000
    w.exercises[0].sets[0].weight += 2.5
    const saved = completedWorkout(w, 9000)
    expect(records(saved, [saved, prior])).toEqual([
      { id: 'one', exerciseId: 'bench-press', value: '52.5 kg' },
    ])
  })
})

describe('rest timer', () => {
  it('calculates remaining time from timestamps and keeps paused countdowns constant', () => {
    const running = { end: 25000, total: 20 }
    const paused = { ...running, paused: 10 }
    expect(remaining(running, 15000)).toBe(10)
    expect(remaining(running, 50000)).toBe(0)
    expect(remaining(paused, 50000)).toBe(10)
    expect(adjustRest(paused, 15, 50000)).toMatchObject({ paused: 25, total: 35 })
    expect(adjustRest(running, 15, 15000)).toMatchObject({ end: 40000, total: 35 })
    expect(adjustRest(running, -15, 15000)).toBeUndefined()
  })
})
