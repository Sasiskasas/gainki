import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  ChevronRight,
  Clock3,
  Dumbbell,
  Layers,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
  CalendarCheck,
} from 'lucide-react'
import { uid, useGainki } from './context'
import { CustomizeButton, Modal, Confirm } from './ui'
import { planExercise, plannedSet } from './data'
import { getExercise } from './exercises'
import type { Routine, Workout, WorkoutExercise } from './types'
import { formatSet } from './workoutModel'
import './routines.css'

import Anatomy from './AnatomyViewer'
function artSrc(art: string) {
  return '/art-' + art + '.webp'
}
export function Metadata({ routine: r }: { routine: Routine | Workout }) {
  const n = r.exercises.length
  const sets = r.exercises.flatMap((e) => e.sets)
  return (
    <div className="routine-meta">
      <span>
        <Dumbbell />
        {n} {n === 1 ? 'exercise' : 'exercises'}
      </span>
      <span>
        <Layers />
        {'duration' in r ? sets.filter((s) => s.done).length + '/' : ''}
        {sets.length} sets
      </span>
      {'minutes' in r && (
        <span>
          <Clock3 />
          {r.minutes} min
        </span>
      )}
    </div>
  )
}
type View = (r: Routine) => void
export function RoutineRows({
  routines,
  onView,
  choice,
}: {
  routines: Routine[]
  onView: View
  choice?: string
}) {
  const { startWorkout, active } = useGainki()
  return (
    <div className="routine-rows">
      {routines.map((r) => (
        <div key={r.id} className="routine-row">
          <button className="routine-link" onClick={() => onView(r)}>
            <img alt="" src={artSrc(r.art)} />
            <span>
              <b>{r.name}</b>
              <small>
                {r.exercises.length} {r.exercises.length === 1 ? 'exercise' : 'exercises'}
                <i />
                {r.minutes} min
              </small>
            </span>
            {choice === r.id ? (
              <Check size={18} color="var(--accent)" />
            ) : choice || active ? (
              <ChevronRight size={18} />
            ) : null}
          </button>
          {!choice && !active && (
            <button aria-label={'Start ' + r.name} className="routine-play" onClick={() => startWorkout(r)}>
              <Play size={15} fill="currentColor" />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function Routines({ start, viewRoutine, edit }: { start?: boolean; viewRoutine: View; edit: View }) {
  const { routines, startWorkout, active } = useGainki()
  function create() {
    edit({ id: uid(), name: '', exercises: [], art: '0', minutes: 45 })
  }
  return (
    <div className="routines-page">
      <div className="page-heading">
        <h1>{start ? 'Workout' : 'My routines'}</h1>
        <button className="btn" onClick={create}>
          <Plus size={18} />
          New routine
        </button>
      </div>
      {start && (
        <div className="quick-banner">
          <div className="hero-art" />
          <div>
            <h2>Quick workout</h2>
            <p>Choose exercises as you train.</p>
            <button className="btn primary" onClick={() => startWorkout()}>
              <Plus size={17} />
              Start empty workout
            </button>
          </div>
        </div>
      )}
      {start && <h2 className="rt-select">My routines</h2>}
      <div className="routines-grid">
        {routines.map((r) => (
          <article className="panel rt-card" key={r.id}>
            <button className="rt-link" onClick={() => viewRoutine(r)}>
              <img alt="" src={artSrc(r.art)} />
              <h2>{r.name}</h2>
              <Metadata routine={r} />
            </button>
            <div className="row">
              <button className="btn" onClick={() => viewRoutine(r)}>
                Details
              </button>
              <button className="icon-btn" title="Edit routine" onClick={() => edit(r)}>
                <Pencil size={16} />
              </button>
              {!active && (
                <button className="btn primary push-right" onClick={() => startWorkout(r)}>
                  <Play size={14} fill="currentColor" />
                  Start
                </button>
              )}
            </div>
          </article>
        ))}
        {!routines.length && (
          <button className="panel create-rt" onClick={create}>
            <Plus size={20} />
            Create your first routine
          </button>
        )}
      </div>
    </div>
  )
}

function Coverage({ r }: { r: Routine }) {
  const [selected, setSelected] = useState<string>()
  const coverage: Record<string, number> = {}
  for (const entry of r.exercises) {
    const exercise = getExercise(entry.exerciseId)
    for (const key of [exercise.muscle, ...exercise.secondary]) {
      coverage[key] = (coverage[key] || 0) + entry.sets.length * (key === exercise.muscle ? 1 : 0.5)
    }
  }
  return (
    <div className="rt-coverage">
      <Anatomy coverage={coverage} selected={selected} onSelect={setSelected} />
      <p className="muted">
        {selected
          ? selected + ' · ' + (coverage[selected] || 0) + ' weighted sets'
          : 'Select a muscle to see its coverage.'}{' '}
        Secondary muscles count as half a set.
      </p>
    </div>
  )
}
export function RoutineDetail({
  routine: r,
  onClose,
  edit,
  setToday,
}: {
  routine: Routine
  onClose: () => void
  edit: View
  setToday: View
}) {
  const { startWorkout, active, viewExercise, todayId, nav } = useGainki()
  const [coverage, setCoverage] = useState(false)
  const footer = (
    <div className="row">
      <button className="btn" onClick={() => edit(r)}>
        <Pencil size={15} />
        Edit
      </button>
      <button className="btn primary push-right" onClick={() => (active ? nav('workout') : startWorkout(r))}>
        <Play size={14} fill="currentColor" />
        {active ? 'Resume workout' : 'Start workout'}
      </button>
    </div>
  )
  return (
    <Modal
      title={r.name}
      onClose={onClose}
      footer={footer}
      actions={<CustomizeButton section="workout" scope={{ routineId: r.id }} />}
    >
      <Metadata routine={r} />
      <div className="row rt-detail-tools">
        <button className={'btn' + (coverage ? ' primary' : '')} onClick={() => setCoverage((v) => !v)}>
          <Box size={16} />
          {coverage ? 'Exercises' : '3D coverage'}
        </button>
        <button className="btn" disabled={todayId === r.id} onClick={() => setToday(r)}>
          <CalendarCheck size={16} />
          {todayId === r.id ? 'On dashboard' : 'Set for today'}
        </button>
      </div>
      {coverage ? (
        <Coverage r={r} />
      ) : (
        r.exercises.map((e, i) => (
          <button
            key={e.id}
            className="rt-exercise"
            onClick={() => viewExercise(e.exerciseId, { routineId: r.id })}
          >
            <span>{i + 1}</span>
            <div>
              <b>{getExercise(e.exerciseId).name}</b>
              <small>
                {e.sets.length} {e.sets.length === 1 ? 'set' : 'sets'} ·{' '}
                {[...new Set(e.sets.map(formatSet))].join(', ')}
              </small>
            </div>
            <ChevronRight className="push-right" size={18} />
          </button>
        ))
      )}
    </Modal>
  )
}

type EditorProps = { routine: Routine; existing: boolean; onClose: () => void; save: View; remove: View }
export function RoutineEditor({ routine, existing, onClose, save, remove }: EditorProps) {
  const [r, setRoutine] = useState(routine)
  const [confirm, setConfirm] = useState(false)
  const [expanded, setExpanded] = useState<string>()
  const { pickExercises } = useGainki()
  function change(index: number, exercise?: WorkoutExercise, delta = 0) {
    const exercises = r.exercises.slice()
    exercises.splice(index, 1)
    if (exercise) exercises.splice(index + delta, 0, exercise)
    setRoutine({ ...r, exercises })
  }
  function add() {
    pickExercises((ids) =>
      setRoutine((current) => ({
        ...current,
        exercises: [...current.exercises, ...ids.map((id) => planExercise(id))],
      })),
    )
  }
  const valid =
    r.name.trim() &&
    r.exercises.length > 0 &&
    r.minutes > 0 &&
    r.minutes <= 1440 &&
    r.exercises.every((e) => e.sets.every((s) => s.reps >= 1 && s.weight >= 0))
  const footer = (
    <div className="row">
      {existing && (
        <button className="icon-btn rt-delete" onClick={() => setConfirm(true)} aria-label="Delete routine">
          <Trash2 size={18} />
        </button>
      )}
      <button className="btn push-right" onClick={onClose}>
        Cancel
      </button>
      <button disabled={!valid} className="btn primary" onClick={() => save({ ...r, name: r.name.trim() })}>
        Save routine
      </button>
    </div>
  )
  return (
    <Modal title={existing ? 'Edit routine' : 'New routine'} onClose={onClose} footer={footer}>
      <div className="rt-form">
        <div className="row">
          <label>
            Routine name
            <input
              placeholder="Full body"
              value={r.name}
              maxLength={54}
              onChange={(e) => setRoutine({ ...r, name: e.target.value })}
            />
          </label>
          <label>
            Minutes
            <input
              type="number"
              min={1}
              max={1440}
              value={r.minutes || ''}
              onChange={(e) => setRoutine({ ...r, minutes: Math.floor(+e.target.value) })}
            />
          </label>
        </div>
        <div className="row rt-art">
          {['Torii', 'Wave', 'Pagoda', 'Samurai'].map((name, i) => (
            <button
              key={name}
              onClick={() => setRoutine({ ...r, art: String(i) })}
              aria-pressed={r.art === String(i)}
            >
              <img src={artSrc(String(i))} alt={name} />
            </button>
          ))}
        </div>
        <h3>Exercises</h3>
        <div>
          {r.exercises.map((e, i) => {
            const name = getExercise(e.exerciseId).name
            return (
              <div key={e.id} className="rt-edit">
                <div className="row">
                  <button
                    className="rt-expand"
                    aria-expanded={expanded === e.id}
                    onClick={() => setExpanded(expanded === e.id ? undefined : e.id)}
                  >
                    <b>{name}</b>
                    <small>{e.sets.length} sets · Edit targets</small>
                  </button>
                  <button
                    aria-label={'Move ' + name + ' up'}
                    className="icon-btn"
                    disabled={!i}
                    onClick={() => change(i, e, -1)}
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    aria-label={'Move ' + name + ' down'}
                    className="icon-btn"
                    disabled={i === r.exercises.length - 1}
                    onClick={() => change(i, e, 1)}
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button aria-label={'Remove ' + name} className="icon-btn" onClick={() => change(i)}>
                    <X size={16} />
                  </button>
                </div>
                {expanded === e.id && (
                  <div className="rt-targets">
                    {e.sets.map((s, j) => (
                      <div className="row" key={s.id}>
                        <span>{j + 1}</span>
                        <label>
                          kg
                          <input
                            type="number"
                            step={0.25}
                            min={0}
                            value={s.weight || ''}
                            placeholder="0"
                            onChange={(ev) =>
                              change(i, {
                                ...e,
                                sets: e.sets.map((v) => (v === s ? { ...v, weight: +ev.target.value } : v)),
                              })
                            }
                          />
                        </label>
                        <label>
                          reps
                          <input
                            type="number"
                            min={1}
                            value={s.reps || ''}
                            onChange={(ev) =>
                              change(i, {
                                ...e,
                                sets: e.sets.map((v) =>
                                  v === s ? { ...v, reps: Math.floor(+ev.target.value) } : v,
                                ),
                              })
                            }
                          />
                        </label>
                        <button
                          className="icon-btn"
                          disabled={e.sets.length <= 1}
                          aria-label="Remove set"
                          onClick={() => change(i, { ...e, sets: e.sets.filter((v) => v !== s) })}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                    <button
                      className="btn"
                      onClick={() => {
                        const s = e.sets.at(-1)
                        change(i, { ...e, sets: [...e.sets, plannedSet(s?.weight, s?.reps)] })
                      }}
                    >
                      <Plus size={15} />
                      Add set
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <button className="btn" onClick={add}>
          <Plus size={16} />
          Add exercises
        </button>
      </div>
      {confirm && (
        <Confirm
          title="Delete routine?"
          action="Delete"
          onClose={() => setConfirm(false)}
          onConfirm={() => remove(r)}
        >
          Your logged workouts will be kept.
        </Confirm>
      )}
    </Modal>
  )
}
