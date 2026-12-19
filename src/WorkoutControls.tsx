import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Minus, Pause, Play, Plus, Timer, Trash2 } from 'lucide-react'
import type { LoggedSet, Workout } from './types'
import type { Config, Scope } from './preferences'
import { useGainki } from './context'
import { CustomizeButton, Modal } from './ui'
import { adjustRest, clock, remaining } from './workoutModel'
import { useClock } from './workoutHooks'

export function modules(cfg: Config, items: Record<string, ReactNode>) {
  return cfg.order.filter((key) => cfg.visible[key]).map((key) => <Fragment key={key}>{items[key]}</Fragment>)
}

export function Stopwatch({ start }: { start: number }) {
  const now = useClock()
  return <span>{clock(Math.max(0, Math.floor((now - start) / 1000)))}</span>
}

type Rest = NonNullable<Workout['rest']>

export function Countdown({ rest }: { rest: Rest }) {
  const now = useClock()
  return <span>{clock(remaining(rest, now))}</span>
}

export function TimerPanel({ scope, next }: { scope: Scope; next?: string }) {
  const { active, config, updateActive } = useGainki()
  const cfg = config('timer', scope)
  const rest = active?.rest
  const now = useClock()
  const left = rest ? remaining(rest, Math.max(now, Date.now())) : cfg.seconds
  const set = (value?: Rest) => updateActive((w) => ({ ...w, rest: value }))
  const toggle = () => {
    if (!rest) set({ end: Date.now() + cfg.seconds * 1000, total: cfg.seconds, exerciseId: scope.exerciseId })
    else if (rest.paused !== undefined)
      set({ ...rest, end: Date.now() + rest.paused * 1000, paused: undefined })
    else set({ ...rest, paused: remaining(rest) })
  }
  const action = !rest ? 'Start' : rest.paused ? 'Resume' : 'Pause'
  return (
    <div className={'wk-timer wk-' + cfg.density} data-active={!!rest}>
      <div className="wk-row">
        <Timer size={18} />
        <strong>Rest</strong>
        <b role="timer">{clock(left)}</b>
        <span className="wk-push" />
        <button className="wk-link" aria-label={action + ' rest timer'} onClick={toggle}>
          {rest && !rest.paused ? <Pause size={15} /> : <Play size={15} />} {action}
        </button>
        {rest && (
          <button className="wk-link" onClick={() => set()}>
            Skip
          </button>
        )}
        <CustomizeButton section="timer" scope={scope} />
      </div>
      {rest &&
        modules(cfg, {
          progress: <progress aria-label="Rest remaining" max={rest.total} value={left} />,
          controls: (
            <div className="wk-row wk-adjust">
              <button onClick={() => set(adjustRest(rest, -15))}>−15 s</button>
              <button onClick={() => set(adjustRest(rest, 15))}>+15 s</button>
            </div>
          ),
          next: next && <p className="wk-next">Up next · {next}</p>,
        })}
    </div>
  )
}

type NumericField = 'weight' | 'reps' | 'rpe'
export const fieldNames = { weight: 'Weight (kg)', reps: 'Reps', rpe: 'RPE' }

export function NumberControl({
  field,
  set,
  index,
  cfg,
  change,
}: {
  field: NumericField
  set: LoggedSet
  index: number
  cfg: Config
  change: (patch: Partial<LoggedSet>) => void
}) {
  const step = field === 'weight' ? cfg.increment : field === 'reps' ? 1 : 0.5
  const limit = field === 'rpe' ? 10 : 9999
  const label = fieldNames[field] + ', set ' + (index + 1)
  const value = set[field] ?? 0
  const update = (num: number) => {
    const next = Math.min(
      limit,
      Math.max(0, field === 'reps' ? Math.floor(num) : Math.round(num * 100) / 100),
    )
    change({ [field]: field === 'rpe' && !next ? undefined : next })
  }
  const button = (direction: -1 | 1) => (
    <button
      type="button"
      disabled={direction === 1 ? value >= limit : value <= 0}
      aria-label={(direction === 1 ? 'Increase ' : 'Decrease ') + label}
      onClick={() => update(value + step * direction)}
    >
      {direction === 1 ? <Plus size={16} /> : <Minus size={16} />}
    </button>
  )
  return (
    <div className="wk-value" data-buttons={cfg.input !== 'keyboard'}>
      {cfg.input !== 'keyboard' && button(-1)}
      <input
        type="number"
        aria-label={label}
        min={0}
        max={limit}
        step={step}
        readOnly={cfg.input === 'stepper'}
        inputMode={field === 'reps' ? 'numeric' : 'decimal'}
        value={value || (field === 'weight' && cfg.prefill !== 'blank' ? 0 : '')}
        placeholder={field === 'weight' ? '0' : '–'}
        onFocus={(event) => event.target.select()}
        onChange={(event) => update(Number(event.target.value) || 0)}
      />
      {cfg.input !== 'keyboard' && button(1)}
    </div>
  )
}

export function EditSet({
  original,
  index,
  config,
  onChange,
  onDelete,
  onClose,
  complete,
}: {
  original: LoggedSet
  index: number
  config: Config
  onChange: (set: LoggedSet) => void
  onDelete: () => void
  onClose: () => void
  complete: boolean
}) {
  const [draft, setDraft] = useState(original)
  const [confirm, setConfirm] = useState(false)
  const invalid = (complete || original.done) && !draft.reps
  return (
    <Modal
      title={'Edit set ' + (index + 1)}
      className="wk-modal"
      onClose={onClose}
      footer={
        <>
          <button className="btn danger" onClick={() => (confirm ? onDelete() : setConfirm(true))}>
            <Trash2 size={16} /> {confirm ? 'Confirm removal' : 'Remove set'}
          </button>
          <button className="btn primary" disabled={invalid} onClick={() => onChange(draft)}>
            {complete ? 'Complete set' : 'Save set'}
          </button>
        </>
      }
    >
      <div className="wk-editor">
        {(['weight', 'reps', 'rpe'] as const).map((field) => (
          <div key={field} className="wk-row">
            {fieldNames[field]}
            <NumberControl
              field={field}
              set={draft}
              cfg={config}
              index={index}
              change={(patch) => {
                setDraft({ ...draft, ...patch })
                setConfirm(false)
              }}
            />
          </div>
        ))}
        <p className="muted">
          {invalid
            ? 'Enter reps to complete this set.'
            : 'Leave weight at 0 for bodyweight. RPE is optional effort on a scale of 1–10.'}
        </p>
      </div>
    </Modal>
  )
}

export const gesture = { tap: 'Tap', double: 'Double tap', hold: 'Hold' }

/** Keyboard activation remains a single action with every touch setting. */
export function Complete({
  set,
  index,
  cfg,
  focus,
  onToggle,
}: {
  set: LoggedSet
  index: number
  cfg: Config
  focus: boolean
  onToggle: () => void
}) {
  const hold = useRef<number | undefined>(undefined)
  const last = useRef(-Infinity)
  const [hint, showHint] = useState(false)
  const method = cfg.completion
  const clear = () => window.clearTimeout(hold.current)
  useEffect(() => clear, [])
  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => showHint(false), 950)
    return () => clearTimeout(id)
  }, [hint])
  const action = set.done ? 'Undo' : 'Complete'
  const title = gesture[method] + ' to ' + action.toLowerCase() + ' set ' + (index + 1)
  return (
    <button
      className={'wk-complete' + (focus ? ' wk-big' : '')}
      data-gesture={method}
      aria-pressed={set.done}
      title={title}
      aria-label={action + ' set ' + (index + 1)}
      onPointerDown={(event) => {
        if (method !== 'hold' || event.button !== 0) return
        clear()
        event.currentTarget.setPointerCapture(event.pointerId)
        hold.current = window.setTimeout(() => {
          hold.current = undefined
          onToggle()
        }, 550)
      }}
      onPointerCancel={clear}
      onPointerUp={clear}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        if (!event.detail || method === 'tap') {
          onToggle()
          return
        }
        if (method === 'hold') {
          if (hold.current !== undefined) showHint(true)
          return
        }
        const now = performance.now()
        if (now - last.current <= 500) {
          last.current = -Infinity
          showHint(false)
          onToggle()
        } else {
          last.current = now
          showHint(true)
        }
      }}
    >
      <Check size={focus ? 22 : 18} strokeWidth={2.5} />
      {focus && (method === 'tap' ? action + ' set' : title)}
      {hint && !focus && <span>{gesture[method]}</span>}
    </button>
  )
}
