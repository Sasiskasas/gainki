import { useEffect, useState, useRef } from 'react'
import {
  BookmarkPlus,
  Check,
  CircleCheck,
  Clock3,
  Dumbbell,
  List,
  Maximize,
  MoreHorizontal,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from 'lucide-react'
import { useGainki, volume } from './context'
import { getExercise } from './exercises'
import { overrideSetting } from './preferences'
import type { Workout } from './types'
import { Confirm, CustomizeButton, Modal } from './ui'
import { ExerciseCard } from './ExerciseCard'
import { Countdown, modules, Stopwatch, TimerPanel } from './WorkoutControls'
import { useWakeLock, vibrate } from './workoutHooks'
import { activePosition, clock, completedWorkout, formatSet, nextPosition, records } from './workoutModel'
import './workout.css'

function Stats({ workout: w, live = false }: { workout: Workout; live?: boolean }) {
  const count = w.exercises.reduce((total, e) => total + e.sets.filter((s) => s.done).length, 0)
  return (
    <div className="wk-stats">
      <span>
        <Clock3 size={16} /> <b>{live ? <Stopwatch start={w.startedAt} /> : clock(w.duration)}</b>
      </span>
      <span>
        <Dumbbell size={16} /> <b>{volume(w).toLocaleString()} kg</b> <small>volume</small>
      </span>
      <span>
        <CircleCheck size={16} />{' '}
        <b>
          {count} {count === 1 ? 'set' : 'sets'}
        </b>{' '}
        <small>done</small>
      </span>
    </div>
  )
}

export function WorkoutClock() {
  const { active, config, updateActive, toast } = useGainki()
  const rest = active?.rest
  const cfg = config('workout', { routineId: active?.routineId, workoutId: active?.id })
  useEffect(() => {
    if (!rest || rest.paused !== undefined) return
    const id = window.setTimeout(
      () => {
        updateActive((current) => (current.rest === rest ? { ...current, rest: undefined } : current))
        vibrate(cfg.haptics, [100, 80, 100])
        toast('Rest complete')
      },
      Math.max(0, rest.end - Date.now()),
    )
    return () => clearTimeout(id)
  }, [rest, updateActive, toast, cfg.haptics])
  return null
}

export function WorkoutTracker() {
  const { active, config, setPrefs, updateActive, finishWorkout, discardWorkout, pickExercises } = useGainki()
  const w = active!
  const scope = { routineId: w.routineId, workoutId: w.id }
  const cfg = config('workout', scope)
  const focus = cfg.mode === 'focus'
  const [dialog, setDialog] = useState<'finish' | 'discard' | 'options' | 'timer'>()
  const close = () => setDialog(undefined)
  const { exercise, set } = activePosition(w)
  const timerExercise = w.rest?.exerciseId ?? exercise?.exerciseId
  const timerScope = {
    ...scope,
    exerciseId: timerExercise,
    type: timerExercise && getExercise(timerExercise).type,
  }
  const upcoming = set?.done ? nextPosition(w, exercise, set.id) : set && { exercise, set }
  const next =
    upcoming &&
    getExercise(upcoming.exercise.exerciseId).name +
      ' · Set ' +
      (upcoming.exercise.sets.indexOf(upcoming.set) + 1) +
      ' · ' +
      formatSet(upcoming.set)
  const sets = w.exercises.flatMap((e) => e.sets)
  const count = sets.filter((s) => s.done).length
  const allDone = count > 0 && count === sets.length
  const invalid = sets.some((s) => s.done && !s.reps)
  const rest = w.rest
  useWakeLock(cfg.wake)
  const changeMode = (mode: 'overview' | 'focus') => {
    setPrefs((p) => overrideSetting(p, 'workout:' + w.id, 'workout', 'mode', mode))
    if (mode === 'overview' && exercise?.collapsed) {
      updateActive({
        ...w,
        exercises: w.exercises.map((e) => (e === exercise ? { ...e, collapsed: false } : e)),
      })
    }
  }
  const timerPanel = <TimerPanel scope={timerScope} next={next} />
  const timerAnchor = useRef<HTMLDivElement>(null)
  const [outside, setOutside] = useState(false)
  useEffect(() => {
    if (!cfg.visible.timer || !timerAnchor.current || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setOutside(!entry.isIntersecting))
    observer.observe(timerAnchor.current)
    return () => observer.disconnect()
  }, [cfg.visible.timer])
  const notes = (
    <textarea
      rows={2}
      className="wk-note"
      aria-label="Workout notes"
      placeholder="Workout notes"
      value={w.notes}
      onChange={(event) => updateActive({ ...w, notes: event.target.value })}
    />
  )
  const add = (
    <button className="btn wk-add" onClick={() => pickExercises()}>
      <Plus size={18} /> Add exercise
    </button>
  )
  return (
    <div className={'wk-page wk-' + cfg.density}>
      <div className="page-heading wk-heading">
        <h1>{w.name}</h1>
        <button className="icon-btn" aria-label="Workout options" onClick={() => setDialog('options')}>
          <MoreHorizontal size={21} />
        </button>
        <div className="wk-push" />
        <button className="btn primary" aria-label="Finish workout" onClick={() => setDialog('finish')}>
          <Check size={18} /> Finish<span> workout</span>
        </button>
      </div>
      <div className="wk-row wk-tools">
        <div className="wk-segment" role="group" aria-label="Workout mode">
          <button aria-pressed={!focus} onClick={() => changeMode('overview')}>
            <List size={16} /> Overview
          </button>
          <button aria-pressed={focus} onClick={() => changeMode('focus')}>
            <Maximize size={15} /> Focus
          </button>
        </div>
        <CustomizeButton section="workout" scope={scope} />
        <div className="wk-push" />
        {!cfg.visible.timer && (
          <button className="wk-link" aria-label="Open rest timer" onClick={() => setDialog('timer')}>
            <Timer size={18} />
            {rest && <Countdown rest={rest} />}
          </button>
        )}
        {w.exercises.length > 0 && add}
      </div>
      {cfg.order.some((key) => cfg.visible[key]) && (
        <div className="panel wk-widgets">
          {modules(cfg, {
            stats: <Stats workout={w} live />,
            progress: (
              <div className="wk-progress wk-row">
                <progress aria-label="Workout progress" value={count} max={Math.max(1, sets.length)} />
                <b>
                  {count}/{sets.length} sets
                </b>
              </div>
            ),
            timer: <div ref={timerAnchor}>{timerPanel}</div>,
            notes,
          })}
        </div>
      )}
      {!exercise ? (
        <div className="panel wk-empty">
          <Dumbbell size={30} />
          <h2>Start your first set</h2>
          <p className="muted">Choose exercises to add to your workout.</p>
          {add}
        </div>
      ) : (
        <>
          {(focus ? [exercise] : w.exercises).map((item) => (
            <ExerciseCard key={item.id} exercise={item} focus={focus} />
          ))}
          <div className="wk-row wk-bottom">
            {add}
            {allDone && (
              <button className="btn primary" aria-label="Finish workout" onClick={() => setDialog('finish')}>
                <Check size={16} />
                Finish workout
              </button>
            )}
          </div>
        </>
      )}
      {cfg.visible.timer && outside && rest && (
        <button className="wk-float" onClick={() => setDialog('timer')} aria-label="Open rest timer">
          <Timer size={17} />
          <Countdown rest={rest} />
        </button>
      )}
      {dialog === 'timer' && (
        <Modal title="Rest timer" onClose={close}>
          {timerPanel}
        </Modal>
      )}
      {dialog === 'options' && (
        <Modal
          title="Workout options"
          onClose={close}
          footer={
            <button className="btn primary" onClick={close}>
              Done
            </button>
          }
        >
          <div className="wk-options">
            <label>
              Workout name
              <input
                value={w.name}
                maxLength={70}
                onChange={(event) => updateActive({ ...w, name: event.target.value })}
                onBlur={() => {
                  if (!w.name.trim()) updateActive({ ...w, name: 'Quick workout' })
                }}
              />
            </label>
            {notes}
            <button className="btn danger" onClick={() => setDialog('discard')}>
              <Trash2 size={16} />
              Discard workout
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'discard' && (
        <Confirm title="Discard workout?" onClose={close} onConfirm={discardWorkout} action="Discard workout">
          This will remove all sets and notes in this session.
        </Confirm>
      )}
      {dialog === 'finish' && (
        <Modal
          title="Finish workout?"
          className="wk-modal"
          onClose={close}
          actions={<CustomizeButton section="summary" scope={scope} />}
          footer={
            <>
              <button className="btn" onClick={close}>
                Keep training
              </button>
              {count > 0 && !invalid ? (
                <button className="btn primary" onClick={() => finishWorkout(completedWorkout(w))}>
                  Save workout
                </button>
              ) : (
                <button className="btn danger" onClick={() => setDialog('discard')}>
                  Discard workout
                </button>
              )}
            </>
          }
        >
          <div className="wk-options">
            <Stats workout={w} live />
            <p>
              {!count
                ? 'Complete at least one set to save this workout.'
                : invalid
                  ? 'Enter reps for every completed set to save your workout.'
                  : allDone
                    ? 'All sets complete. Ready to save this workout?'
                    : 'Only completed sets will be saved. ' +
                      (sets.length - count) +
                      ' unfinished ' +
                      (sets.length - count === 1 ? 'set will' : 'sets will') +
                      ' be discarded.'}
            </p>
            {notes}
          </div>
        </Modal>
      )}
    </div>
  )
}

export function Summary({ workout: w, onClose }: { workout: Workout; onClose: () => void }) {
  const { history, config, saveRoutine } = useGainki()
  const scope = { routineId: w.routineId, workoutId: w.id }
  const cfg = config('summary', scope)
  const best = records(w, history)
  const full = cfg.detail === 'full'
  return (
    <Modal
      title="Workout complete"
      className="wk-modal"
      onClose={onClose}
      actions={<CustomizeButton section="summary" scope={scope} />}
      footer={
        <>
          <button className="btn" onClick={() => saveRoutine(w)}>
            <BookmarkPlus size={16} /> Save as routine
          </button>
          <button className="btn primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className={'wk-summary wk-' + cfg.density}>
        <div className="wk-row">
          <span className="wk-icon">
            <Check size={20} />
          </span>
          <div>
            <h2>{w.name}</h2>
            <p className="muted">Saved to history</p>
          </div>
        </div>
        {modules(cfg, {
          stats: <Stats workout={w} />,
          records: best.length > 0 && (
            <div className="wk-best">
              <h3 className="wk-row">
                <Trophy size={17} />
                {best.length} personal {best.length === 1 ? 'record' : 'records'}
              </h3>
              {full &&
                best.map((e) => (
                  <p key={e.id}>
                    {getExercise(e.exerciseId).name} · {e.value}
                  </p>
                ))}
            </div>
          ),
          sets: (
            <div>
              {w.exercises.map((e) => (
                <details key={e.id} open={full}>
                  <summary>
                    {getExercise(e.exerciseId).name} · {e.sets.length} {e.sets.length === 1 ? 'set' : 'sets'}
                  </summary>
                  {e.sets.map((s, i) => (
                    <div className="wk-row" key={s.id}>
                      <span className="muted">Set {i + 1}</span> {formatSet(s)} {s.rpe && ' · RPE ' + s.rpe}
                    </div>
                  ))}
                  {cfg.visible.notes && e.notes && <p className="muted">{e.notes}</p>}
                </details>
              ))}
            </div>
          ),
          notes: w.notes && (
            <div>
              <h3>Workout notes</h3>
              <p className="muted">{w.notes}</p>
            </div>
          ),
        })}
      </div>
    </Modal>
  )
}
