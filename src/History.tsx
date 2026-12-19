import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDownUp,
  BookmarkPlus,
  Box,
  CalendarDays,
  Weight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Eye,
  Layers3,
  Play,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import { duration, useGainki, volume } from './context'
import { getExercise } from './exercises'
import type { LoggedSet, Workout } from './types'
import { CustomizeButton, Modal } from './ui'
import './history.css'
import Anatomy from './AnatomyViewer'

// Compare local calendar boundaries, including weeks with a daylight-saving change.
function dateAt(day: number | Date, days = 0) {
  const d = new Date(day)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)
}
function monthStart(day: number | Date, months = 0) {
  const d = new Date(day)
  return new Date(d.getFullYear(), d.getMonth() + months, 1)
}
function shortDay(day: number | Date) {
  return new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function longDay(day: number | Date) {
  return new Date(day).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function Month({
  dates,
  day,
  onDay,
  start,
}: {
  start: number
  dates: number[]
  day?: number
  onDay: (day?: number) => void
}) {
  const today = dateAt(Date.now())
  const [month, setMonth] = useState(() => monthStart(day ?? dates[0] ?? today))
  const next = monthStart(month, 1)
  const count = new Map<number, number>()
  for (const date of dates) {
    const key = +dateAt(date)
    count.set(key, (count.get(key) ?? 0) + 1)
  }
  return (
    <section className="panel gh-panel gh-month" aria-label="Workout calendar">
      <div className="gh-head">
        <h2>
          <CalendarDays size={20} />
          {month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="gh-row">
          <button
            type="button"
            className="gh-text"
            onClick={() => {
              setMonth(monthStart(today))
              onDay(+today)
            }}
          >
            Today
          </button>
          <button
            type="button"
            className="gh-icon"
            aria-label="Previous month"
            disabled={+month <= start}
            onClick={() => setMonth(monthStart(month, -1))}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="gh-icon"
            aria-label="Next month"
            disabled={next > today}
            onClick={() => setMonth(next)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="gh-cal">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label) => (
          <span key={label}>{label}</span>
        ))}
        {Array.from({ length: dateAt(next, -1).getDate() }, (_, i) => {
          const date = dateAt(month, i)
          const n = count.get(+date) ?? 0
          return (
            <button
              key={i}
              type="button"
              className={n ? 'gh-trained' : ''}
              style={!i ? { gridColumn: ((month.getDay() + 6) % 7) + 1 } : undefined}
              disabled={date > today || +date < start}
              aria-pressed={day === +date}
              aria-current={+date === +today ? 'date' : undefined}
              aria-label={longDay(date) + ', ' + n + ' workout' + (n === 1 ? '' : 's')}
              onClick={() => onDay(day === +date ? undefined : +date)}
            >
              {i + 1}
            </button>
          )
        })}
      </div>
    </section>
  )
}

const number = Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const short = Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const countSets = (workout: Workout) =>
  workout.exercises.reduce((total, e) => total + e.sets.filter((s) => s.done).length, 0)
const recentFirst = (a: Workout, b: Workout) => b.startedAt - a.startedAt
const workoutTime = (w: Workout) =>
  new Date(w.startedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const setsText = (n: number) => (n === 1 ? '1 set' : number.format(n) + ' sets')
const periodName = { week: 'Last 7 days', month: 'Last 28 days', year: 'Last 12 months' }
type Period = keyof typeof periodName

function periodStart(period: Period, today: Date) {
  return period === 'year' ? monthStart(today, -11) : dateAt(today, period === 'month' ? -27 : -6)
}

const metrics = {
  sessions: { label: 'Workouts', icon: Dumbbell, sum: () => 1 },
  time: { label: 'Duration', icon: Clock3, sum: (w: Workout) => w.duration },
  sets: { label: 'Sets', icon: Layers3, sum: countSets },
  volume: { label: 'Volume', icon: Weight, sum: volume },
}
type Metric = keyof typeof metrics
const metricIds = Object.keys(metrics) as Metric[]
function totalFor(items: Workout[], metric: Metric) {
  return items.reduce((sum, w) => sum + metrics[metric].sum(w), 0)
}

function summary(value: number, metric: Metric) {
  if (metric === 'time') return value ? duration(value) : '0 min'
  return number.format(value) + (metric === 'volume' ? ' kg' : '')
}

function Stats({ workouts }: { workouts: Workout[] }) {
  return (
    <section className="gh-stats" aria-label="Training totals">
      {metricIds.map((metric) => {
        const { icon: Icon, label } = metrics[metric]
        const total = totalFor(workouts, metric)
        return (
          <div key={metric} className="panel gh-stat">
            <span>
              <Icon size={16} />
              {label}
            </span>
            <strong title={summary(total, metric)}>
              {metric === 'volume' ? (
                <>
                  {(total >= 100000 ? short : number).format(total)} <small>kg</small>
                </>
              ) : (
                summary(total, metric)
              )}
            </strong>
          </div>
        )
      })}
    </section>
  )
}

function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="gh-empty">
      <p>{children}</p>
      {action}
    </div>
  )
}

// Keep hidden tools available without changing saved preferences.
function Reveal({
  labels,
  hidden,
  show,
  setShow,
}: {
  labels: Record<string, string>
  hidden: string[]
  show: boolean
  setShow: (show: boolean) => void
}) {
  if (!hidden.length) return null
  return (
    <button className="gh-reveal" type="button" aria-expanded={show} onClick={() => setShow(!show)}>
      <Eye size={16} />
      {show ? 'Use saved layout' : 'Show ' + hidden.map((id) => labels[id]).join(', ')}
    </button>
  )
}

function SessionList({ items, expanded }: { items: Workout[]; expanded: boolean }) {
  const { viewWorkout } = useGainki()
  const [limit, setLimit] = useState(20)
  const [overridden, setOverridden] = useState<boolean>()
  const open = overridden ?? expanded
  return (
    <section className="panel gh-panel gh-list" aria-label="Workouts">
      <div className="gh-head">
        <h2>
          Workouts <small>{items.length}</small>
        </h2>
        <button type="button" className="gh-text" aria-pressed={open} onClick={() => setOverridden(!open)}>
          {open ? 'Hide exercises' : 'Show exercises'}
        </button>
      </div>
      {items.slice(0, limit).map((w) => {
        const date = new Date(w.startedAt)
        return (
          <button key={w.id} className="gh-session" onClick={() => viewWorkout(w.id)}>
            <span className="gh-date" aria-hidden="true">
              {date.toLocaleDateString('en-US', { month: 'short' })}
              <strong>{date.getDate()}</strong>
            </span>
            <span className="gh-info">
              <span className="gh-sub">
                {date.toLocaleDateString('en-US', {
                  weekday: 'short',
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                · {workoutTime(w)}
                {w.sample ? ' · Sample' : ''}
              </span>
              <strong>{w.name}</strong>
              <span className="gh-meta">
                <span>
                  <Clock3 />
                  {duration(w.duration)}
                </span>
                <span>
                  <Weight />
                  {number.format(volume(w))} kg
                </span>
                <span>
                  <Layers3 />
                  {setsText(countSets(w))}
                </span>
              </span>
              {open && (
                <span className="gh-sub">
                  {w.exercises
                    .filter((ex) => ex.sets.some((s) => s.done))
                    .map((ex) => getExercise(ex.exerciseId).name)
                    .join(' · ')}
                </span>
              )}
            </span>
            <ChevronRight className="muted" size={18} />
          </button>
        )
      })}
      {items.length > limit && (
        <button className="btn gh-more" onClick={() => setLimit(limit + 20)}>
          Show more <ChevronDown size={16} />
        </button>
      )}
    </section>
  )
}

export function History() {
  const { history, config, nav } = useGainki()
  const cfg = config('history')
  const calendar = useRef<HTMLDivElement>(null)
  const results = useRef<HTMLDivElement>(null)
  function pickDay(selected?: number) {
    setDay(selected)
    requestAnimationFrame(() => {
      const pos = results.current?.getBoundingClientRect()
      if (pos && (pos.top < 0 || pos.top > window.innerHeight - 180))
        results.current?.scrollIntoView({ block: 'start' })
    })
  }
  const [query, setQuery] = useState('')
  const [period, setPeriod] = useState<Period | 'all'>('all')
  const [oldest, setOldest] = useState(false)
  const [day, setDay] = useState<number>()
  const [show, setShow] = useState(false)
  const today = dateAt(Date.now())
  const start = period === 'all' ? 0 : +periodStart(period, today)
  const q = query.trim().toLowerCase()
  const matched = history
    .filter(
      (w) =>
        w.startedAt >= start &&
        (!q ||
          w.name.toLowerCase().includes(q) ||
          w.exercises.some((e) => getExercise(e.exerciseId).name.toLowerCase().includes(q))),
    )
    .sort(recentFirst)
  const items = matched.filter((w) => day === undefined || +dateAt(w.startedAt) === day)
  if (oldest) items.reverse()
  const hidden = cfg.order.filter((key) => !cfg.visible[key])
  const blocks = cfg.order.filter((key) => cfg.visible[key] || show)
  const visible = (id: string) => blocks.includes(id)
  const adjacent =
    visible('calendar') &&
    visible('sessions') &&
    Math.abs(blocks.indexOf('calendar') - blocks.indexOf('sessions')) === 1
  const clear = () => {
    setDay(undefined)
    setQuery('')
    setPeriod('all')
  }
  const labels = { calendar: 'calendar', sessions: 'workouts', stats: 'totals' }
  const modules: Record<string, ReactNode> = {
    calendar: (
      <div ref={calendar} className="gh-calendar">
        <Month key={period} dates={matched.map((w) => w.startedAt)} start={start} day={day} onDay={pickDay} />
      </div>
    ),
    stats: <Stats workouts={items} />,
    sessions: (
      <div ref={results} className="gh-results">
        {items.length ? (
          <SessionList key={String(cfg.expanded)} items={items} expanded={cfg.expanded} />
        ) : (
          <div className="panel">
            <Empty
              action={
                <button className="btn" onClick={clear}>
                  Clear filters
                </button>
              }
            >
              No workouts match your filters.
            </Empty>
          </div>
        )}
      </div>
    ),
  }
  return (
    <div className={'gh gh-' + cfg.density}>
      <header className="page-heading">
        <h1>History</h1>
        <div className="gh-row">
          {history.length > 0 && visible('calendar') && (
            <button
              type="button"
              className="icon-btn gh-jump"
              aria-label="Go to calendar"
              onClick={() => calendar.current?.scrollIntoView({ block: 'center' })}
            >
              <CalendarDays size={18} />
            </button>
          )}
          <CustomizeButton section="history" />
        </div>
      </header>
      {!history.length ? (
        <div className="panel">
          <Empty
            action={
              <button className="btn primary" onClick={() => nav('workout')}>
                Start a workout
              </button>
            }
          >
            Your completed workouts will appear here.
          </Empty>
        </div>
      ) : (
        <>
          <div className="gh-tools">
            <label className="gh-search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search workouts or exercises"
                placeholder="Search workouts or exercises"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="History date range"
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value as Period | 'all')
                setDay(undefined)
              }}
            >
              <option value="all">All time</option>
              {Object.entries(periodName).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <button type="button" className="btn" onClick={() => setOldest(!oldest)}>
              <ArrowDownUp size={15} />
              {oldest ? 'Oldest first' : 'Newest first'}
            </button>
            <Reveal labels={labels} hidden={hidden} show={show} setShow={setShow} />
          </div>
          {day !== undefined && (
            <button className="gh-chip" onClick={() => setDay(undefined)}>
              {longDay(day)} <X size={14} />
            </button>
          )}
          <div
            className={
              'gh-grid ' +
              (adjacent
                ? blocks.indexOf('calendar') < blocks.indexOf('sessions')
                  ? 'gh-left'
                  : 'gh-right'
                : '')
            }
          >
            {blocks.map((id) => (
              <div key={id} className={id === 'stats' || !adjacent ? 'gh-span' : ''}>
                {modules[id]}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function WorkoutDetail({ workout: w, onClose }: { workout: Workout; onClose: () => void }) {
  const { deleteWorkout, saveRoutine, startWorkout, viewExercise } = useGainki()
  const [confirm, setConfirm] = useState(false)
  if (confirm) {
    return (
      <Modal
        key="delete"
        title="Delete workout?"
        onClose={() => setConfirm(false)}
        footer={
          <div className="row end">
            <button className="btn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="btn primary"
              onClick={() => {
                deleteWorkout(w.id)
                onClose()
              }}
            >
              Delete workout
            </button>
          </div>
        }
      >
        <p>
          This will permanently remove {w.name} from {longDay(w.startedAt)} and update your progress.
        </p>
      </Modal>
    )
  }
  return (
    <Modal
      title={w.name}
      onClose={onClose}
      actions={
        <button
          className="icon-btn"
          title="Delete workout"
          aria-label="Delete workout"
          onClick={() => setConfirm(true)}
        >
          <Trash2 size={17} />
        </button>
      }
      footer={
        <div className="row end">
          <button
            type="button"
            className="btn"
            onClick={() => {
              saveRoutine(w)
              onClose()
            }}
          >
            <BookmarkPlus size={16} />
            Save as routine
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              onClose()
              startWorkout(w)
            }}
          >
            <Play size={16} />
            Repeat
          </button>
        </div>
      }
    >
      <div className="gh-detail">
        <p className="muted">
          {longDay(w.startedAt)} · {workoutTime(w)}
          {w.sample ? ' · Sample workout' : ''}
        </p>
        <div className="gh-meta">
          <span>
            <Clock3 />
            {duration(w.duration)}
          </span>
          <span>
            <Weight />
            {number.format(volume(w))} kg
          </span>
          <span>
            <Layers3 />
            {setsText(countSets(w))}
          </span>
        </div>
        {w.notes && <p className="gh-notes">{w.notes}</p>}
        {w.exercises.map((e) => {
          const exercise = getExercise(e.exerciseId)
          const sets = e.sets.filter((s) => s.done)
          const hasRpe = sets.some((s) => s.rpe != null)
          const hasWeight = exercise.type !== 'Bodyweight' || sets.some((s) => s.weight > 0)
          if (!sets.length && !e.notes) return null
          return (
            <section key={e.id}>
              <button
                type="button"
                className="gh-exercise"
                onClick={() => viewExercise(e.exerciseId, { routineId: w.routineId })}
              >
                {exercise.name}
                <ChevronRight size={17} />
              </button>
              {sets.length > 0 && (
                <table aria-label={exercise.name + ' sets'}>
                  <thead>
                    <tr>
                      <th>Set</th>
                      {hasWeight && <th>Weight (kg)</th>}
                      <th>Reps</th>
                      {hasRpe && <th>RPE</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {sets.map((s, i) => (
                      <tr key={s.id}>
                        <td>{i + 1}</td>
                        {hasWeight && <td>{number.format(s.weight)}</td>}
                        <td>{s.reps}</td>
                        {hasRpe && <td>{s.rpe ?? '—'}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {e.notes && <p className="gh-notes">{e.notes}</p>}
            </section>
          )
        })}
      </div>
    </Modal>
  )
}

function Trend({ items, period, start }: { items: Workout[]; period: Period; start: Date }) {
  const [metric, setMetric] = useState<Metric>('volume')
  const [highlight, setHighlight] = useState<number>()
  const byMonth = period === 'year'
  const points = useMemo(
    () =>
      Array.from({ length: byMonth ? 12 : period === 'week' ? 7 : 28 }, (_, index) => {
        const date = byMonth ? monthStart(start, index) : dateAt(start, index)
        const end = byMonth ? monthStart(date, 1) : dateAt(date, 1)
        const group = items.filter((w) => w.startedAt >= +date && w.startedAt < +end)
        const value = totalFor(group, metric)
        return {
          title: byMonth
            ? date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
            : shortDay(date),
          label: byMonth
            ? date.toLocaleDateString('en-US', { month: 'short' })
            : period === 'week'
              ? date.toLocaleDateString('en-US', { weekday: 'short' })
              : shortDay(date),
          amount: metric === 'time' ? value / 60 : value,
          display: summary(value, metric),
          count: group.length,
        }
      }),
    [items, metric, start, period, byMonth],
  )
  const max = Math.max(...points.map((p) => p.amount))
  const ticks = Math.max(2, Math.min(4, Math.ceil(max)))
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, max / ticks))))
  const step = Math.max(1, Math.ceil(max / (ticks * magnitude))) * magnitude
  const unit = metric === 'time' ? 'min' : metric === 'volume' ? 'kg' : ''
  const focus = highlight === undefined ? undefined : points[highlight]
  return (
    <section className="panel gh-panel gh-trend">
      <div className="gh-head">
        <h2>Training trend</h2>
        <select
          value={metric}
          aria-label="Chart metric"
          onChange={(e) => setMetric(e.target.value as Metric)}
        >
          {metricIds.map((id) => (
            <option value={id} key={id}>
              {metrics[id].label}
            </option>
          ))}
        </select>
      </div>
      <p className="gh-caption">
        {focus ? (
          <>
            {focus.title} ·{' '}
            <strong>
              {focus.display}
              {metric === 'sessions' ? (focus.count === 1 ? ' workout' : ' workouts') : ''}
            </strong>
          </>
        ) : (
          <>
            Total {metrics[metric].label.toLowerCase()} ·{' '}
            <strong>{summary(totalFor(items, metric), metric)}</strong>
          </>
        )}
      </p>
      {!max ? (
        <Empty>
          {metric === 'volume'
            ? 'No added weight in this range. Switch to sets to include bodyweight exercises.'
            : 'No workouts in this range.'}
        </Empty>
      ) : (
        <div
          className={'gh-chart gh-chart-' + period}
          role="group"
          aria-label={metrics[metric].label + (byMonth ? ' by month' : ' by day')}
        >
          {Array.from({ length: ticks + 1 }, (_, tick) => (
            <span className="gh-gridline" key={tick} style={{ bottom: (tick * 100) / ticks + '%' }}>
              {short.format(step * tick)}
              {unit && ' ' + unit}
            </span>
          ))}
          <div className="gh-bars" onMouseLeave={() => setHighlight(undefined)}>
            {points.map((point, index) => (
              <button
                type="button"
                key={index}
                className={index === highlight ? 'gh-highlight' : ''}
                aria-label={point.title + ', ' + point.display}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => setHighlight(index)}
                onFocus={() => setHighlight(index)}
                onBlur={() => setHighlight(undefined)}
              >
                <span
                  style={{
                    height: point.amount ? Math.max(1.5, (100 * point.amount) / (step * ticks)) + '%' : 0,
                  }}
                />
                {(period !== 'month' || index % 7 === 3) && <small>{point.label}</small>}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function Coverage({ items }: { items: Workout[] }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string>()
  const coverage: Record<string, number> = {}
  for (const w of items) {
    for (const entry of w.exercises) {
      const key = getExercise(entry.exerciseId).muscle
      coverage[key] = (coverage[key] ?? 0) + entry.sets.filter((s) => s.done).length
    }
  }
  const groups = Object.entries(coverage)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
  const max = groups[0]?.[1] || 1
  const bars = (
    <div className="gh-groups">
      {groups.map(([group, n]) => (
        <button
          type="button"
          key={group}
          aria-label={group + ', ' + setsText(n) + '. View in 3D'}
          onClick={() => {
            setSelected(group)
            setOpen(true)
          }}
          className={open && selected === group ? 'gh-chosen' : ''}
        >
          <span>{group}</span>
          <span className="gh-track">
            <span style={{ width: (100 * n) / max + '%' }} />
          </span>
          <strong>{n}</strong>
        </button>
      ))}
    </div>
  )
  return (
    <section className="panel gh-panel gh-coverage">
      <div className="gh-head">
        <h2>Muscle coverage</h2>
        <button
          className="gh-text"
          onClick={() => {
            setSelected(undefined)
            setOpen(true)
          }}
        >
          <Box size={15} />
          View 3D
        </button>
      </div>
      <p className="gh-caption">Completed sets by primary muscle</p>
      {groups.length ? bars : <Empty>No sets in this range.</Empty>}
      {open && (
        <Modal title="Muscle coverage" onClose={() => setOpen(false)} wide>
          <div className="gh-anatomy">
            <Anatomy coverage={coverage} selected={selected} onSelect={setSelected} />
            <div>
              <h3>
                {selected ? selected + ' · ' + setsText(coverage[selected] ?? 0) : 'Sets by primary muscle'}
              </h3>
              {groups.length ? bars : <p className="muted">No sets in this range.</p>}
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}

function Records({ history, start }: { history: Workout[]; start: Date }) {
  const { viewExercise } = useGainki()
  const [all, setAll] = useState(false)
  const best = new Map<string, { set: LoggedSet; date: number }>()
  for (const w of history) {
    for (const e of w.exercises) {
      for (const set of e.sets) {
        if (!set.done) continue
        const current = best.get(e.exerciseId)
        if (
          !current ||
          set.weight > current.set.weight ||
          (set.weight === current.set.weight && set.reps > current.set.reps) ||
          (set.weight === current.set.weight && set.reps === current.set.reps && w.startedAt < current.date)
        ) {
          best.set(e.exerciseId, { set, date: w.startedAt })
        }
      }
    }
  }
  const results = [...best]
    .filter(([, record]) => record.date >= +start)
    .sort((a, b) => b[1].date - a[1].date)
  return (
    <section className="panel gh-panel gh-records">
      <div className="gh-head">
        <h2>Personal records</h2>
        <Trophy aria-hidden="true" size={19} />
      </div>
      <p className="gh-caption">All-time best sets reached in this range</p>
      {!results.length ? (
        <Empty>No new records in this range.</Empty>
      ) : (
        results.slice(0, all ? undefined : 5).map(([id, { set, date }]) => (
          <button type="button" className="gh-record" key={id} onClick={() => viewExercise(id)}>
            <span>
              {getExercise(id).name}
              <small>{shortDay(date)}</small>
            </span>
            <strong>
              {set.weight
                ? number.format(set.weight) + ' kg × ' + set.reps
                : set.reps + (set.reps === 1 ? ' rep' : ' reps')}
            </strong>
            <ChevronRight className="muted" size={15} />
          </button>
        ))
      )}
      {results.length > 5 && (
        <button type="button" className="gh-text gh-more" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : 'View all ' + results.length + ' records'}
          <ChevronDown size={16} />
        </button>
      )}
    </section>
  )
}

export function Progress() {
  const { history, config, nav } = useGainki()
  const cfg = config('progress')
  const [choice, setChoice] = useState<{ initial: Period; value: Period }>()
  const [show, setShow] = useState(false)
  const period = choice?.initial === cfg.period ? choice.value : cfg.period
  const today = dateAt(Date.now())
  const start = periodStart(period, today)
  const items = history.filter((w) => w.startedAt >= +start)
  const hidden = cfg.order.filter((key) => !cfg.visible[key])
  const blocks = cfg.order.filter((key) => cfg.visible[key] || show)
  const adjacent =
    blocks.includes('muscles') &&
    blocks.includes('records') &&
    Math.abs(blocks.indexOf('muscles') - blocks.indexOf('records')) === 1
  const labels = { stats: 'totals', trend: 'trend', records: 'records', muscles: 'muscle coverage' }
  const modules: Record<string, ReactNode> = {
    stats: <Stats workouts={items} />,
    trend: <Trend items={items} period={period} start={start} />,
    records: <Records history={history} start={start} />,
    muscles: <Coverage items={items} />,
  }
  return (
    <div className={'gh gh-' + cfg.density}>
      <header className="page-heading">
        <h1>Progress</h1>
        <div className="gh-row">
          <select
            value={period}
            aria-label="Progress date range"
            onChange={(e) => setChoice({ initial: cfg.period, value: e.target.value as Period })}
          >
            {Object.entries(periodName).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <CustomizeButton section="progress" />
        </div>
      </header>
      {!!hidden.length && (
        <div className="gh-tools">
          <Reveal labels={labels} hidden={hidden} show={show} setShow={setShow} />
        </div>
      )}
      {!history.length && (
        <div className="panel gh-notice">
          <span>Track your first workout to see your progress.</span>
          <button className="btn primary" onClick={() => nav('workout')}>
            Start a workout
          </button>
        </div>
      )}
      <div className="gh-grid">
        {blocks.map((id) => (
          <div key={id} className={adjacent && (id === 'muscles' || id === 'records') ? '' : 'gh-span'}>
            {modules[id]}
          </div>
        ))}
      </div>
      {items.some((w) => w.sample) && (
        <p className="gh-samples">
          Includes sample workouts.{' '}
          <button className="gh-text" onClick={() => nav('settings')}>
            Manage in Settings
          </button>
        </p>
      )}
    </div>
  )
}
