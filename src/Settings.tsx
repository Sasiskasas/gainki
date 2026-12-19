import { useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Download,
  Dumbbell,
  Eye,
  History,
  House,
  Library,
  ListChecks,
  MoreHorizontal,
  Navigation,
  Pencil,
  RotateCcw,
  Search,
  Timer,
  Trophy,
  Upload,
} from 'lucide-react'
import { useGainki } from './context'
import { Modal } from './ui'
import { exercises, getExercise } from './exercises'
import {
  clearSection,
  fields,
  layers,
  overrideSetting,
  resetTarget,
  resolveConfig,
  sections,
  selectPreset,
  validNav,
  type Config,
  type Density,
  type Option,
  type Preferences,
  type Preset,
  type Scope,
  type Section,
  type Setting,
} from './preferences'
import './settings.css'

const icons = {
  home: House,
  workout: Dumbbell,
  card: ListChecks,
  timer: Timer,
  summary: Trophy,
  nav: Navigation,
  history: History,
  progress: ChartNoAxesCombined,
  discover: Compass,
  detail: Library,
}
const navigationIcons = { ...icons, routines: ClipboardList }
const names: Record<Preset, string> = {
  compact: 'Compact',
  standard: 'Standard',
  advanced: 'Advanced',
  custom: 'Custom',
}
const densities: Record<Density, string> = { compact: 'Compact', standard: 'Standard', spacious: 'Spacious' }
const sectionIds = Object.keys(sections) as Section[]

function Profile() {
  const { user, setUser, toast } = useGainki()
  const [name, setName] = useState(user.name)
  const [goal, setGoal] = useState(user.goal)
  const changed = name.trim() !== user.name || goal !== user.goal
  return (
    <form
      id="user-profile"
      className="panel gk-settings-panel"
      onSubmit={(event) => {
        event.preventDefault()
        if (!name.trim()) return
        setUser({ name: name.trim(), goal })
        setName(name.trim())
        toast('Profile saved')
      }}
    >
      <h2>Profile</h2>
      <label className="gk-display-name">
        Display name
        <input
          required
          autoComplete="nickname"
          maxLength={36}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="gk-goal-label">Weekly workout goal</div>
      <div className="gk-segment" aria-label="Weekly workout goal" role="group">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <button
            type="button"
            aria-label={n + (n === 1 ? ' workout' : ' workouts')}
            aria-pressed={goal === n}
            key={n}
            onClick={() => setGoal(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <button className="btn primary" disabled={!changed || !name.trim()}>
        Save profile
      </button>
    </form>
  )
}

function Backups() {
  const { history, clearSamples, exportBackup, importBackup, toast } = useGainki()
  const file = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<File | 'samples' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function close() {
    if (!busy) {
      setConfirm(null)
      setError('')
    }
  }
  async function restore() {
    if (!confirm) return
    if (confirm === 'samples') {
      clearSamples()
      toast('Sample workouts removed')
      close()
      return
    }
    setBusy(true)
    try {
      await importBackup(confirm)
      setConfirm(null)
      toast('Backup restored')
      setError('')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not read the backup. Choose a valid Gainki backup.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel gk-settings-panel">
      <h2>Data and backups</h2>
      <p className="muted">
        Gainki saves data in this browser. Download a backup to keep your workouts, routines and settings.
      </p>
      <div className="gk-backup">
        <button type="button" className="btn" onClick={exportBackup}>
          <Download size={16} />
          Export backup
        </button>
        <button type="button" className="btn" onClick={() => file.current?.click()}>
          <Upload size={16} />
          Restore backup
        </button>
      </div>
      <input
        hidden
        ref={file}
        type="file"
        accept=".json,application/json"
        aria-label="Select backup"
        onChange={(e) => {
          const backup = e.target.files?.[0]
          if (backup) setConfirm(backup)
          else toast('No backup selected')
          e.target.value = ''
        }}
      />
      {history.some((w) => w.sample) && (
        <button type="button" className="gk-clear" onClick={() => setConfirm('samples')}>
          Remove sample workouts
        </button>
      )}
      {confirm && (
        <Modal
          title={confirm === 'samples' ? 'Remove sample workouts?' : 'Restore backup?'}
          onClose={close}
          footer={
            <div className="row end">
              <button className="btn" disabled={busy} onClick={close}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy} onClick={restore}>
                {confirm === 'samples' ? 'Remove samples' : busy ? 'Restoring…' : 'Restore backup'}
              </button>
            </div>
          }
        >
          <p className="gk-restore">
            {confirm === 'samples' ? (
              'This deletes the sample workouts used in History and Progress. Your logged sessions and routines will stay intact.'
            ) : (
              <>
                Restoring <strong>{confirm.name}</strong> replaces all data on this device, including any
                workout in progress. Export a backup first to keep a copy.
              </>
            )}
          </p>
          {error && (
            <p role="alert" className="gk-error">
              {error}
            </p>
          )}
        </Modal>
      )}
    </section>
  )
}

export function Settings() {
  const { config, customize, prefs, user } = useGainki()
  return (
    <div className="gk-settings">
      <header className="page-heading">
        <h1>Settings</h1>
      </header>
      <div className="gk-settings-grid">
        <section className="panel gk-settings-panel gk-sections">
          <h2>Customize your interface</h2>
          <p className="muted">
            Choose a preset or adjust each section. Preview changes before applying them.
          </p>
          {sectionIds.map((section) => {
            const Icon = icons[section]
            const count = Object.keys(prefs).filter((key) => key !== 'global' && prefs[key][section]).length
            return (
              <button key={section} onClick={() => customize(section)}>
                <Icon size={18} />
                <span>
                  {sections[section].label}
                  {count > 0 && (
                    <small>
                      {count} {count === 1 ? 'override' : 'overrides'}
                    </small>
                  )}
                </span>
                <span className="muted">{names[config(section).preset]}</span>
                <ChevronRight size={16} />
              </button>
            )
          })}
        </section>
        <div className="gk-settings-side">
          <Profile key={JSON.stringify(user)} />
          <Backups />
        </div>
      </div>
    </div>
  )
}

type Layer = 'global' | 'exercise' | 'type' | 'routine' | 'workout'
const layerNames: Record<Layer, string> = {
  global: 'Global',
  type: 'Exercise type',
  exercise: 'Individual exercise',
  routine: 'Routine',
  workout: 'Current workout',
}
const exerciseTypes = [...new Set(exercises.map((e) => e.type))]
const sortedExercises = [...exercises].sort((a, b) => a.name.localeCompare(b.name))

function Switch({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id?: string
  label: string
  checked: boolean
  disabled?: boolean
  onChange: () => void
}) {
  return (
    <button
      type="button"
      id={id}
      className="gk-switch"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
    >
      <span />
    </button>
  )
}

function ResetButton({
  label,
  onClick,
  disabled,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  const title = 'Restore inheritance for ' + label
  return (
    <button
      type="button"
      className="gk-tool"
      aria-label={title}
      title={title}
      disabled={disabled}
      onClick={onClick}
    >
      <RotateCcw size={14} />
    </button>
  )
}

export function Customizer({
  section,
  scope = {},
  onClose,
}: {
  section: Section
  scope?: Scope
  onClose: () => void
}) {
  const { prefs, setPrefs, routines, active, toast } = useGainki()
  const [draft, setDraft] = useState<Preferences>(prefs)
  const [preview, setPreview] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const definition = sections[section]
  const targets: Layer[] = ['global']
  if (['card', 'timer', 'detail'].includes(section)) targets.push('type', 'exercise')
  if (['card', 'timer', 'workout', 'summary', 'detail', 'discover'].includes(section) && routines.length)
    targets.push('routine')
  if (
    ['card', 'timer', 'workout', 'summary', 'detail', 'discover'].includes(section) &&
    (active || scope.workoutId)
  )
    targets.push('workout')
  const existingLayer = layers(scope)
    .reverse()
    .find((id) => id !== 'global' && prefs[id]?.[section])
  const initialLayer = existingLayer?.split(':')[0] as Layer | undefined
  const [layer, setLayer] = useState<Layer>(() =>
    initialLayer && targets.includes(initialLayer)
      ? initialLayer
      : scope.exerciseId && targets.includes('exercise')
        ? 'exercise'
        : scope.type && targets.includes('type')
          ? 'type'
          : scope.routineId && targets.includes('routine')
            ? 'routine'
            : scope.workoutId && targets.includes('workout')
              ? 'workout'
              : 'global',
  )
  const [type, setType] = useState(scope.type ?? exerciseTypes[0])
  const [exerciseId, setExerciseId] = useState(scope.exerciseId ?? sortedExercises[0].id)
  const [routineId, setRoutineId] = useState(
    routines.find((r) => r.id === scope.routineId)?.id ?? routines[0]?.id,
  )
  const exerciseScope = { type: getExercise(exerciseId).type, exerciseId }
  const contextualExercise = scope.exerciseId && targets.includes('exercise') ? exerciseScope : {}
  const selected: Scope =
    layer === 'global'
      ? {}
      : layer === 'type'
        ? { type }
        : layer === 'exercise'
          ? exerciseScope
          : layer === 'routine'
            ? { ...contextualExercise, routineId }
            : {
                ...contextualExercise,
                routineId: scope.routineId ?? active?.routineId,
                workoutId: scope.workoutId ?? active?.id,
              }
  const chain = layers(selected)
  const key = chain[chain.length - 1]
  const patch = draft[key]?.[section]
  const config = resolveConfig(draft, section, selected)
  const base = resetTarget(draft, section, selected)
  const count = config.order.filter((id) => config.visible[id]).length
  const isNav = section === 'nav'
  const edit = (field: Setting, value: Config[Option] | Density | string[] | undefined) => {
    const next = overrideSetting(draft, key, section, field, value)
    if (isNav && !validNav(resolveConfig(next, section))) {
      toast('Choose three to five destinations')
      return
    }
    setDraft(next)
  }
  const choose = (preset: Preset) => setDraft(selectPreset(draft, key, section, preset))
  const move = (index: number, delta: number) => {
    const order = config.order.slice()
    order.splice(index + delta, 0, order.splice(index, 1)[0])
    edit('order', order)
  }
  const inherit = (field: Setting, label: string, explicit: boolean) =>
    explicit ? (
      <ResetButton
        label={label}
        onClick={() => edit(field, undefined)}
        disabled={
          isNav && !validNav(resolveConfig(overrideSetting(draft, key, section, field, undefined), section))
        }
      />
    ) : null
  function reset() {
    setResetOpen(false)
    setDraft(clearSection(draft, key, section))
  }
  const changed = Object.keys({ ...prefs, ...draft }).filter(
    (id) => prefs[id]?.[section] !== draft[id]?.[section],
  )
  function apply() {
    setPrefs((current) => {
      let next = current
      for (const id of changed) {
        const value = draft[id]?.[section]
        next = value ? { ...next, [id]: { ...next[id], [section]: value } } : clearSection(next, id, section)
      }
      return next
    })
    onClose()
    toast('Interface updated')
  }
  const actions = (
    <button className="gk-preview-toggle btn" onClick={() => setPreview(!preview)}>
      {preview ? (
        <>
          <Pencil size={15} />
          Edit
        </>
      ) : (
        <>
          <Eye size={15} />
          Preview
        </>
      )}
    </button>
  )
  const footer = (
    <div className="gk-custom-footer">
      <div
        className="gk-reset-box"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setResetOpen(false)
        }}
      >
        <button className="btn ghost" aria-expanded={resetOpen} onClick={() => setResetOpen(!resetOpen)}>
          <RotateCcw size={15} />
          Reset
          <ChevronDown size={14} />
        </button>
        {resetOpen && (
          <div className="gk-reset-menu panel">
            <button
              onClick={() => {
                choose(base)
                setResetOpen(false)
              }}
            >
              Reset to {names[base]} preset
            </button>
            <button
              onClick={() => {
                if (layer === 'global') reset()
                else choose('standard')
                setResetOpen(false)
              }}
            >
              Reset to app defaults
            </button>
            {layer !== 'global' && <button onClick={reset}>Restore all inheritance</button>}
          </div>
        )}
      </div>
      <button className="btn" onClick={onClose}>
        Cancel
      </button>
      <button className="btn primary" onClick={apply}>
        Apply{changed.length > 1 ? ' (' + changed.length + ')' : ''}
      </button>
    </div>
  )
  return (
    <Modal
      title={definition.label}
      className="gk-custom"
      wide
      onClose={onClose}
      actions={actions}
      footer={footer}
    >
      <div className={'gk-custom-body' + (preview ? ' gk-previewing' : '')}>
        <div className="gk-options">
          {targets.length > 1 && (
            <div className="gk-scope">
              <div className="gk-option-row">
                <label htmlFor="gk-scope">Apply to</label>
                <select id="gk-scope" value={layer} onChange={(e) => setLayer(e.target.value as Layer)}>
                  {targets.map((id) => (
                    <option key={id} value={id}>
                      {layerNames[id]}
                    </option>
                  ))}
                </select>
              </div>
              {layer === 'type' && (
                <select aria-label="Exercise type" value={type} onChange={(e) => setType(e.target.value)}>
                  {exerciseTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                      {draft['type:' + t]?.[section] ? ' · Customized' : ''}
                    </option>
                  ))}
                </select>
              )}
              {layer === 'exercise' && (
                <select
                  aria-label="Exercise"
                  value={exerciseId}
                  onChange={(e) => setExerciseId(e.target.value)}
                >
                  {sortedExercises.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                      {draft['exercise:' + e.id]?.[section] ? ' · Customized' : ''}
                    </option>
                  ))}
                </select>
              )}
              {layer === 'routine' && (
                <select aria-label="Routine" value={routineId} onChange={(e) => setRoutineId(e.target.value)}>
                  {routines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                      {draft['routine:' + r.id]?.[section] ? ' · Customized' : ''}
                    </option>
                  ))}
                </select>
              )}
              <small>
                {layer === 'global'
                  ? 'More specific overrides stay in place.'
                  : layer === 'workout'
                    ? 'Temporary changes expire when this workout ends.'
                    : 'Only changed settings override inherited values.'}
              </small>
            </div>
          )}
          <h3>Interface preset</h3>
          <div className="gk-segment" role="group" aria-label="Interface preset">
            {(Object.keys(names) as Preset[]).map((id) => (
              <button key={id} aria-pressed={config.preset === id} onClick={() => choose(id)}>
                {names[id]}
              </button>
            ))}
          </div>
          <div className="gk-option-row gk-density">
            <label htmlFor="gk-density">Density</label>
            <select
              id="gk-density"
              value={config.density}
              onChange={(e) => edit('density', e.target.value as Density)}
            >
              {Object.entries(densities).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            {inherit('density', 'density', !!patch?.density)}
          </div>
          <h3>
            {isNav ? 'Primary destinations' : 'Visible components'}
            {inherit('order', 'order', !!patch?.order)}
          </h3>
          {isNav && (
            <p className="gk-hint">
              Choose 3–5 destinations. {count === 5 ? 'Hide one to add another.' : 'Others stay under More.'}
            </p>
          )}
          {section === 'card' && <p className="gk-hint">Hidden fields keep their saved values.</p>}
          <div className="gk-components">
            {config.order.map((id, index) => {
              const label = definition.components[id]
              const visible = config.visible[id]
              const setting = `visible.${id}` as const
              return (
                <div key={id} className={'gk-option-row' + (visible ? '' : ' gk-hidden-row')}>
                  <Switch
                    label={label}
                    checked={visible}
                    disabled={isNav && (visible ? count <= 3 : count >= 5)}
                    onChange={() => edit(setting, !visible)}
                  />
                  <span>{label}</span>
                  {inherit(setting, label, patch?.visible?.[id] !== undefined)}
                  <div className="gk-arrows">
                    <button
                      className="gk-tool"
                      aria-label={'Move ' + label + ' up'}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      className="gk-tool"
                      aria-label={'Move ' + label + ' down'}
                      disabled={index === config.order.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={15} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          <h3>Behavior</h3>
          {definition.options.map((id) => {
            const { label, note, choices } = fields[id]
            return (
              <div key={id} className="gk-option-row gk-behavior">
                <label htmlFor={'gk-' + id}>
                  {label}
                  {note && <small>{note}</small>}
                </label>
                {choices ? (
                  <select
                    id={'gk-' + id}
                    value={String(config[id])}
                    onChange={(e) => {
                      const choice = choices.find(([value]) => String(value) === e.target.value)
                      if (choice) edit(id, choice[0])
                    }}
                  >
                    {choices.map(([value, name]) => (
                      <option key={String(value)} value={String(value)}>
                        {name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Switch
                    id={'gk-' + id}
                    label={label}
                    checked={!!config[id]}
                    onChange={() => edit(id, !config[id])}
                  />
                )}
                {inherit(id, label, patch?.[id] !== undefined)}
              </div>
            )
          })}
          {patch && (
            <p className="gk-hint">
              <RotateCcw size={13} />
              Restores that setting to its inherited value.
            </p>
          )}
        </div>
        <MiniPreview section={section} config={config} />
      </div>
    </Modal>
  )
}

function MiniPreview({ section, config: c }: { section: Section; config: Config }) {
  const shown = c.order.filter((id) => c.visible[id])
  const week = c.weekStarts === 'sun' ? 'SMTWTFS' : 'MTWTFSS'
  const start = Math.floor(c.seconds / 60) + ':' + String(c.seconds % 60).padStart(2, '0')
  const compactStat = (
    <div className="gk-p-flex">
      <span>45 min</span>
      <strong>4,280 kg</strong>
      <span>18 sets</span>
    </div>
  )
  const days = (
    <div className="gk-p-days">
      {week.split('').map((d, i) => (
        <span key={i}>
          {d}
          <b>{i % 2 === 0 && i !== 6 ? <Check size={12} /> : i + 1}</b>
        </span>
      ))}
    </div>
  )
  const time = <strong className="gk-p-time">{start}</strong>
  const bar = <div className="gk-p-bar" />
  const modules: Record<string, ReactNode> = {
    hero: (
      <div className="gk-p-hero">
        <strong>Push Day</strong>
        <span>Start workout</span>
      </div>
    ),
    week: (
      <>
        <b>This week</b>
        {days}
      </>
    ),
    routines: (
      <>
        <b>Routines</b>
        <div className="gk-p-flex">
          <span>Push Day</span>
          <span>Pull Day</span>
          <span>Leg Day</span>
        </div>
      </>
    ),
    recent: (
      <>
        <b>Recent workouts</b>
        <p>Leg Day · 55 min</p>
      </>
    ),
    stats: compactStat,
    progress: (
      <>
        {section === 'timer' ? null : '3 of 18 sets'}
        {bar}
      </>
    ),
    notes: <span>Notes</span>,
    timer: (
      <>
        <Timer size={14} /> Rest · 1:30
      </>
    ),
    controls: (
      <div className="gk-p-flex">
        <span>−15s</span>
        <b>Pause</b>
        <span>+15s</span>
      </div>
    ),
    next: 'Up next · Bench Press · Set 2',
    records: (
      <>
        <Trophy size={14} /> Personal record · 60 kg
      </>
    ),
    sets: (
      <>
        <b>Bench Press · 3 sets</b>
        {c.detail === 'full' && <p>60 × 8 &nbsp; 60 × 8 &nbsp; 60 × 7</p>}
      </>
    ),
    search: (
      <>
        <Search size={14} /> Search exercises
      </>
    ),
    filters: (
      <div className="gk-p-flex">
        <span>Muscles</span>
        <span>Equipment</span>
      </div>
    ),
    results: (
      <>
        <b>Bench Press</b>
        {c.expanded && <p>Chest · Barbell</p>}
      </>
    ),
    targets: 'Chest · Triceps · Shoulders',
    instructions: (
      <>
        <b>Instructions</b>
        <p>Plant your feet and brace your core.</p>
      </>
    ),
    history: (
      <>
        <b>Previous sessions</b>
        {c.expanded && <p>60 × 8 &nbsp; 60 × 8 &nbsp; 60 × 7</p>}
      </>
    ),
    trend: (
      <div className="gk-p-chart">
        {[10, 26, 19, 30, 17, 40, 36].map((n) => (
          <span key={n} style={{ height: n }} />
        ))}
      </div>
    ),
    muscles: (
      <>
        <Activity size={14} /> Muscle coverage
      </>
    ),
    sessions: (
      <>
        <b>Push Day · 45 min</b>
        {c.expanded && <p>Bench Press · Shoulder Press</p>}
      </>
    ),
    calendar: (
      <>
        <b>Calendar</b>
        {days}
      </>
    ),
    progression: 'Try another rep next time.',
  }
  const numbers: Record<string, string> = {
    previous: '55 × 8',
    weight: c.prefill === 'blank' ? '–' : c.prefill === 'previous' ? '55' : '60',
    reps: c.prefill === 'blank' ? '–' : '8',
    rpe: '8',
  }
  const columns = shown.filter((id) => Object.hasOwn(numbers, id))
  if (section === 'card' && columns.length) {
    modules[columns[0]] = (
      <div className="gk-p-fields">
        {columns.map((id) => (
          <div key={id}>
            <span>{{ previous: 'Previous', weight: 'kg', reps: 'Reps', rpe: 'RPE' }[id]}</span>
            <b>
              {id !== 'previous' && c.input !== 'keyboard' ? '− ' : ''}
              {numbers[id]}
              {id !== 'previous' && c.input !== 'keyboard' ? ' +' : ''}
            </b>
          </div>
        ))}
      </div>
    )
  }
  const title = {
    home: '',
    workout: c.mode === 'focus' ? 'Focus · Bench Press' : 'Push Day',
    timer: 'Rest',
    card: 'Bench Press',
    summary: 'Workout complete',
    nav: '',
    discover: { library: 'Exercise library', equipment: 'Equipment', anatomy: '3D anatomy' }[c.view],
    detail: 'Bench Press',
    progress: { week: 'Last 7 days', month: 'Last 28 days', year: 'Last 12 months' }[c.period],
    history: 'History',
  }[section]
  return (
    <aside className={'gk-preview gk-p-' + c.density}>
      <h3>
        <Eye size={16} />
        Preview<span>Sample</span>
      </h3>
      <div className="gk-preview-body">
        {title && <strong className="gk-p-title">{title}</strong>}
        {section === 'workout' && c.mode === 'focus' && <strong className="gk-p-time">60 kg × 8</strong>}
        {section === 'timer' && time}
        {section === 'nav' ? (
          <div className="gk-p-links">
            {shown.map((id) => {
              const Icon = navigationIcons[id as keyof typeof navigationIcons]
              return (
                <div key={id}>
                  <Icon size={16} />
                  {c.navLabels && sections.nav.components[id]}
                </div>
              )
            })}
            <div>
              <MoreHorizontal size={16} />
              {c.navLabels && 'More'}
            </div>
          </div>
        ) : (
          shown.map(
            (id) =>
              modules[id] && (
                <div className="gk-p-piece" key={id}>
                  {modules[id]}
                </div>
              ),
          )
        )}
        {section === 'card' && (
          <div className="gk-p-done">
            <Check size={14} />
            {{ tap: 'Tap', double: 'Double tap', hold: 'Hold' }[c.completion]} to complete
          </div>
        )}
        {!shown.length && <p className="muted">All optional components are hidden.</p>}
      </div>
      <div className="gk-p-behaviors">
        {sections[section].options.map((id) => {
          const field = fields[id]
          const value = field.choices?.find(([k]) => k === c[id])?.[1] ?? (c[id] ? 'On' : 'Off')
          return (
            <div key={id}>
              <span>{field.label}</span>
              <b>{value}</b>
            </div>
          )
        })}
      </div>
    </aside>
  )
}
