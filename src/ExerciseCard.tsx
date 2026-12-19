import { Fragment, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import type { LoggedSet, WorkoutExercise } from './types'
import { getExercise } from './exercises'
import { useGainki, uid } from './context'
import { CustomizeButton, Modal } from './ui'
import { Complete, EditSet, fieldNames, gesture, NumberControl } from './WorkoutControls'
import { activePosition, formatSet, newSet, nextPosition, previousSets, toggleSet } from './workoutModel'
import { vibrate } from './workoutHooks'

export function ExerciseCard({ exercise: e, focus }: { exercise: WorkoutExercise; focus: boolean }) {
  const { active, history, config, updateActive, viewExercise } = useGainki()
  const w = active!
  const info = getExercise(e.exerciseId)
  const scope = { workoutId: w.id, routineId: w.routineId, type: info.type, exerciseId: info.id }
  const cfg = config('card', scope)
  const timer = config('timer', scope)
  const index = w.exercises.indexOf(e)
  const { exercise, set: currentSet } = activePosition(w)
  const selected = e === exercise
  const current = selected ? currentSet : (e.sets.find((s) => !s.done) ?? e.sets.at(-1))
  const currentIndex = current ? e.sets.indexOf(current) : -1
  const done = e.sets.filter((s) => s.done).length
  const historySets = previousSets(history, e.exerciseId)
  const referenceSets = historySets.length ? historySets : previousSets(history, e.exerciseId, true)
  const prior = referenceSets[currentIndex] ?? referenceSets.at(-1)
  const previousLabel = !historySets.length && referenceSets.length ? 'Example' : 'Previous'
  const [dialog, setDialog] = useState<'options'>()
  const [edit, setEdit] = useState<{ index: number; complete: boolean }>()
  const [confirmRemove, setConfirmRemove] = useState(false)
  const hide = () => {
    setDialog(undefined)
    setConfirmRemove(false)
  }
  const update = (patch: Partial<WorkoutExercise>, selectId?: string) =>
    updateActive((workout) => ({
      ...workout,
      ...(selectId ? { currentId: e.id, setId: selectId } : {}),
      exercises: workout.exercises.map((entry) => (entry.id === e.id ? { ...entry, ...patch } : entry)),
    }))
  const select = (item: WorkoutExercise, set?: LoggedSet) => {
    updateActive((workout) => ({
      ...workout,
      currentId: item.id,
      setId: set?.id,
      exercises: workout.exercises.map((entry) =>
        entry.id === item.id ? { ...entry, collapsed: false } : entry,
      ),
    }))
  }
  const addSet = () => {
    const set = newSet(uid(), e, historySets, cfg.prefill)
    update({ sets: [...e.sets, set], collapsed: false }, set.id)
  }
  const updateSet = (set: LoggedSet, patch: Partial<LoggedSet>) => {
    update({ sets: e.sets.map((item) => (item === set ? { ...item, ...patch } : item)) }, set.id)
  }
  const toggle = (set: LoggedSet, i: number) => {
    if (!set.done && !set.reps) {
      setEdit({ index: i, complete: true })
      return
    }
    const updated = toggleSet(w, e, set, cfg, timer)
    updateActive(updated)
    vibrate(config('workout', scope).haptics)
    if (!focus && updated.currentId !== e.id) {
      requestAnimationFrame(() =>
        document.getElementById('exercise-' + updated.currentId)?.scrollIntoView({ block: 'nearest' }),
      )
    }
  }
  const move = (delta: number) => {
    const exercises = w.exercises.slice()
    exercises.splice(index, 1)
    exercises.splice(index + delta, 0, e)
    updateActive({ ...w, exercises })
    hide()
  }
  const next = nextPosition(w, e, current?.id)
  const complete = (set: LoggedSet, i: number) => (
    <Complete key={set.id} set={set} index={i} cfg={cfg} focus={focus} onToggle={() => toggle(set, i)} />
  )
  const fields = cfg.order.filter(
    (key): key is keyof typeof fieldNames => key in fieldNames && cfg.visible[key],
  )
  const input = (field: keyof typeof fieldNames, set: LoggedSet, i: number) => (
    <NumberControl
      field={field}
      set={set}
      index={i}
      cfg={cfg}
      change={(patch) => updateSet(set, set.done && patch.reps === 0 ? { ...patch, done: false } : patch)}
    />
  )
  const columns = cfg.order.filter((key) => cfg.visible[key] && (key === 'previous' || key in fieldNames))
  const table = (
    <div className="wk-table-wrap">
      <table className="wk-table">
        <thead>
          <tr>
            <th>Set</th>
            {columns.map((key) => (
              <th key={key}>
                {key === 'previous' ? previousLabel : fieldNames[key as keyof typeof fieldNames]}
              </th>
            ))}
            <th>{cfg.completion === 'tap' ? 'Done' : gesture[cfg.completion]}</th>
          </tr>
        </thead>
        <tbody>
          {e.sets.map((set, i) => (
            <tr
              key={set.id}
              className={set.done ? 'wk-done' : ''}
              aria-current={selected && set === current ? 'step' : undefined}
            >
              <td>
                <button
                  className="wk-index"
                  aria-label={'Edit set ' + (i + 1)}
                  title="Edit or remove set"
                  onClick={() => setEdit({ index: i, complete: false })}
                >
                  {i + 1} <Pencil size={11} />
                </button>
              </td>
              {columns.map((key) =>
                key === 'previous' ? (
                  <td key={key} className="wk-prev">
                    {formatSet(referenceSets[i])}
                  </td>
                ) : (
                  <td key={key}>{input(key as keyof typeof fieldNames, set, i)}</td>
                ),
              )}
              <td>{complete(set, i)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  const showPrevious = cfg.visible.previous
  const nextName =
    next &&
    (next.exercise !== e ? getExercise(next.exercise.exerciseId).name + ' · ' : '') +
      'Set ' +
      (next.exercise.sets.indexOf(next.set) + 1) +
      ' · ' +
      formatSet(next.set)
  const targets = current && (
    <div className="wk-targets">
      {showPrevious && (
        <span>
          {previousLabel} <b>{formatSet(prior)}</b>
        </span>
      )}
      <span>
        Target <b>{formatSet({ weight: current.targetWeight, reps: current.targetReps })}</b>
      </span>
    </div>
  )
  const focusControls = current && (
    <>
      <div className="wk-set-head wk-row">
        <button
          className="icon-btn"
          aria-label="Previous set"
          disabled={currentIndex === 0}
          onClick={() => select(e, e.sets[currentIndex - 1])}
        >
          <ChevronLeft size={20} />
        </button>
        <button className="wk-link" onClick={() => setEdit({ index: currentIndex, complete: false })}>
          Set {currentIndex + 1} of {e.sets.length} <Pencil size={14} />
        </button>
        <button
          className="icon-btn"
          aria-label="Next set"
          disabled={currentIndex === e.sets.length - 1}
          onClick={() => select(e, e.sets[currentIndex + 1])}
        >
          <ChevronRight size={20} />
        </button>
      </div>
      {(!showPrevious || columns[0] === 'previous') && targets}
      <div className="wk-focus-inputs">
        {fields.map((field) => (
          <div key={field}>
            {fieldNames[field]}
            {input(field, current, currentIndex)}
          </div>
        ))}
        {!fields.length && (
          <button className="btn" onClick={() => setEdit({ index: currentIndex, complete: false })}>
            Edit set
          </button>
        )}
      </div>
      {showPrevious && columns[0] !== 'previous' && targets}
      <div className="wk-focus-actions">
        {complete(current, currentIndex)}
        {next && (
          <button className="wk-link" onClick={() => select(next.exercise, next.set)}>
            Up next · {nextName}
            <ArrowRight size={15} />
          </button>
        )}
        {!next && current.done && <p className="muted">All sets complete. Finish when ready.</p>}
      </div>
    </>
  )
  const progression = historySets.length > 0 && prior && !current?.done && prior.reps > 0 && (
    <div className="wk-tip">
      <TrendingUp size={16} />{' '}
      <span>
        Progression ·{' '}
        {prior.weight && prior.rpe && prior.rpe <= 8
          ? 'Try ' + (prior.weight + cfg.increment) + ' kg for ' + prior.reps + ' reps if your form holds.'
          : 'Aim for ' +
            (prior.reps + 1) +
            ' reps' +
            (prior.weight ? ' at ' + prior.weight + ' kg' : '') +
            ' if comfortable.'}
      </span>
    </div>
  )
  const notes = (
    <input
      className="wk-note"
      aria-label={info.name + ' notes'}
      placeholder="Exercise notes"
      value={e.notes}
      onChange={(event) => update({ notes: event.target.value })}
    />
  )
  const widgets = cfg.order.filter(
    (key) => cfg.visible[key] && (key === 'notes' || key === 'progression' || key === columns[0]),
  )
  if (!columns.length) widgets.unshift('sets')
  return (
    <section
      id={'exercise-' + e.id}
      className={'panel wk-card wk-' + cfg.density + (focus ? ' wk-focus' : '')}
      aria-label={info.name}
    >
      {focus && (
        <div className="wk-switch-exercise wk-row">
          <button
            aria-label="Previous exercise"
            className="icon-btn"
            disabled={!index}
            onClick={() => select(w.exercises[index - 1])}
          >
            <ChevronLeft size={20} />
          </button>
          <label className="wk-picker">
            Exercise {index + 1} of {w.exercises.length} <ChevronDown size={16} />
            <select
              aria-label="Current exercise"
              value={e.id}
              onChange={(event) => select(w.exercises.find((ex) => ex.id === event.target.value)!)}
            >
              {w.exercises.map((item, i) => (
                <option value={item.id} key={item.id}>
                  {i + 1}. {getExercise(item.exerciseId).name}
                </option>
              ))}
            </select>
          </label>
          <button
            aria-label="Next exercise"
            className="icon-btn"
            disabled={index >= w.exercises.length - 1}
            onClick={() => select(w.exercises[index + 1])}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      <div className="wk-row wk-card-head">
        {!focus && (
          <span className="wk-icon" data-complete={done > 0 && done === e.sets.length}>
            {done && done === e.sets.length ? <Check size={18} /> : String(index + 1).padStart(2, '0')}
          </span>
        )}
        <div className="wk-name">
          <h2>
            <button title="View exercise" onClick={() => viewExercise(info.id)}>
              {info.name}
            </button>
          </h2>
          <span className="muted">
            {info.muscle} · {done}/{e.sets.length} sets
          </span>
        </div>
        <CustomizeButton section="card" scope={scope} />
        <button
          className="icon-btn"
          aria-label={'Options for ' + info.name}
          onClick={() => setDialog('options')}
        >
          <MoreHorizontal size={19} />
        </button>
        {!focus && (
          <button
            className="icon-btn"
            aria-label={(e.collapsed ? 'Expand ' : 'Collapse ') + info.name}
            aria-expanded={!e.collapsed}
            onClick={() => update({ collapsed: !e.collapsed })}
          >
            {e.collapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
          </button>
        )}
      </div>
      {(focus || !e.collapsed) && (
        <>
          {widgets.map((key) => (
            <Fragment key={key}>
              {key === 'notes' ? notes : key === 'progression' ? progression : focus ? focusControls : table}
            </Fragment>
          ))}
          <div className="wk-row wk-footer">
            <button className="wk-link" onClick={addSet}>
              <Plus size={16} /> Add set
            </button>
            {!focus && !selected && (
              <button className="wk-link" onClick={() => select(e)}>
                Make current
              </button>
            )}
          </div>
        </>
      )}
      {edit && e.sets[edit.index] && (
        <EditSet
          original={e.sets[edit.index]}
          index={edit.index}
          config={cfg}
          complete={edit.complete}
          onClose={() => setEdit(undefined)}
          onChange={(draft) => {
            if (edit.complete) toggle(draft, edit.index)
            else updateSet(e.sets[edit.index], draft)
            setEdit(undefined)
          }}
          onDelete={() => {
            update({ sets: e.sets.filter((_, i) => i !== edit.index) })
            setEdit(undefined)
          }}
        />
      )}
      {dialog && (
        <Modal title={info.name} onClose={hide}>
          <div className="wk-options">
            {notes}
            <button className="btn" disabled={!index} onClick={() => move(-1)}>
              <ChevronUp size={16} /> Move earlier
            </button>
            <button className="btn" disabled={index === w.exercises.length - 1} onClick={() => move(1)}>
              <ChevronDown size={16} /> Move later
            </button>
            <button
              className="btn danger"
              onClick={() => {
                if (!confirmRemove) {
                  setConfirmRemove(true)
                  return
                }
                updateActive({ ...w, exercises: w.exercises.filter((item) => item !== e) })
                hide()
              }}
            >
              <Trash2 size={16} /> {confirmRemove ? 'Confirm removal of all sets' : 'Remove exercise'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
