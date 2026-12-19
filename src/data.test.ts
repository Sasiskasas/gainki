import { describe, expect, it } from 'vitest'
import { begin, initialData, prepareExercise, readData } from './data'
import { overrideSetting } from './preferences'
import { toggleSet } from './workoutModel'

describe('Saved session lifecycle', () => {
  it('round-trips an active workout, earlier sessions, routines and all relevant preferences', () => {
    const data = initialData()
    const active = begin(data, data.routines[0])
    data.prefs = overrideSetting(data.prefs, 'workout:' + active.id, 'workout', 'mode', 'focus')
    data.prefs = overrideSetting(data.prefs, 'exercise:bench-press', 'card', 'visible.weight', false)
    const exercise = active.exercises[0]
    exercise.sets[0].rpe = 7.5
    exercise.notes = 'Slow descent'
    data.active = toggleSet(
      active,
      exercise,
      exercise.sets[0],
      { advance: true, collapse: true },
      { autoRest: true, seconds: 90 },
    )
    const encoded = JSON.stringify(data)
    expect(readData(encoded)).toEqual(data)
    expect(readData(encoded).active?.exercises[0].sets[0].weight).toBe(60)
    data.active = null
    const saved = readData(JSON.stringify(data))
    expect(Object.keys(saved.prefs)).toEqual(['exercise:bench-press'])
  })

  it('keeps new set values separate from the targets and respects scoped prefill choices', () => {
    const data = initialData()
    data.prefs = overrideSetting(data.prefs, 'global', 'card', 'prefill', 'blank')
    data.prefs = overrideSetting(data.prefs, 'exercise:bench-press', 'card', 'prefill', 'previous')
    data.history.forEach((w) => {
      w.sample = false
    })
    const previous = data.history.find((w) => w.routineId === 'push')!.exercises[0]
    previous.sets[0].weight = 48
    const plan = data.routines[0]
    const session = begin(data, plan)
    expect(session.exercises[0].sets[0]).toMatchObject({ weight: 48, targetWeight: 60, done: false })
    expect(session.exercises[1].sets[0]).toMatchObject({
      weight: 0,
      reps: 0,
      targetWeight: 20,
      targetReps: 10,
    })
    data.prefs = overrideSetting(data.prefs, 'workout:' + session.id, 'card', 'prefill', 'blank')
    expect(prepareExercise(data, session, 'bench-press').sets[0].weight).toBe(0)
    session.exercises[0].sets[0].weight = 66
    expect(previous.sets[0].weight).toBe(48)
    expect(plan.exercises[0].sets[0].weight).toBe(60)
  })

  it('allows an empty history, no routines and a first workout without setup', () => {
    const data = { ...initialData(), history: [], routines: [], todayId: '' }
    const session = begin(data, ['push-up'])
    expect(session.exercises[0].sets[0]).toMatchObject({ weight: 0, reps: 0, done: false })
    expect(readData(JSON.stringify({ ...data, active: session })).active).toEqual(session)
  })

  it('does not use sample sessions as real previous performance', () => {
    const data = initialData()
    data.prefs = overrideSetting({}, 'global', 'card', 'prefill', 'previous')
    const quick = begin(data, ['bench-press'])
    expect(quick.exercises[0].sets[0].weight).toBe(0)
  })

  it('rejects invalid workouts, unknown exercises and duplicate record IDs before restore', () => {
    const data = initialData()
    const encode = () => readData(JSON.stringify(data))
    const record = data.history[0]
    data.history.push(record)
    expect(encode).toThrow()
    data.history.pop()
    record.exercises[0].sets[0].weight = -1
    expect(encode).toThrow()
    record.exercises[0].sets[0].weight = 12
    record.exercises[0].exerciseId = 'not-in-library'
    expect(encode).toThrow()
  })
})
