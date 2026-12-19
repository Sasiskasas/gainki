import { useEffect, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  Ellipsis,
  Layers,
  ListRestart,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Timer,
  Weight,
} from 'lucide-react'
import { useGainki, duration, volume } from './context'
import type { Routine, Workout } from './types'
import { Modal } from './ui'
import { RoutineRows, Metadata } from './Routines'
import './home.css'

type Props = { viewRoutine: (r: Routine) => void; setToday: (r: Routine) => void }

function Greeting({ date }: { date: Date }) {
  const { user, customize } = useGainki()
  const salutation = date.getHours() < 12 ? 'morning' : date.getHours() < 18 ? 'afternoon' : 'evening'
  return (
    <header className="page-heading home-heading">
      <div>
        <h1>
          Good {salutation}, {user.name.split(' ')[0]}
          <span className="greeting-stop">.</span>
        </h1>
        <p>
          {date.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>
      </div>
      <button className="btn custom-home" aria-label="Customize dashboard" onClick={() => customize('home')}>
        <SlidersHorizontal size={17} />
        <span>Customize</span>
      </button>
    </header>
  )
}

function Hero({ setToday, viewRoutine }: Props) {
  const { routines, todayId, active, startWorkout, nav } = useGainki()
  const [options, setOptions] = useState(false)
  const routine = routines.find((r) => r.id === todayId) ?? routines[0]
  const current = active ?? routine
  return (
    <section className="hero">
      <div className="hero-art" />
      <div className="hero-content">
        <div className="eyebrow">
          <span />
          {active ? 'In progress' : 'Today’s workout'}
        </div>
        <h2>{current?.name || 'Quick workout'}</h2>
        {current ? <Metadata routine={current} /> : <p>Build a session as you go.</p>}
        <div className="hero-actions row">
          <button className="btn primary" onClick={() => (active ? nav('workout') : startWorkout(routine))}>
            <Play size={16} fill="currentColor" />
            {active ? 'Resume workout' : 'Start workout'}
          </button>
          {!active && (
            <button className="btn options" aria-label="Workout options" onClick={() => setOptions(true)}>
              <Ellipsis size={21} />
            </button>
          )}
        </div>
      </div>
      {options && (
        <Modal title="Today’s workout" onClose={() => setOptions(false)}>
          <div className="today-actions">
            {routine && (
              <button
                className="nav-item"
                onClick={() => {
                  setOptions(false)
                  viewRoutine(routine)
                }}
              >
                <Pencil size={18} />
                View or edit {routine.name}
                <ChevronRight size={17} className="push-right" />
              </button>
            )}
            <button className="nav-item" onClick={() => startWorkout()}>
              <Plus size={19} />
              Start empty workout
            </button>
            <button className="nav-item" onClick={() => nav('routines')}>
              <ListRestart size={19} />
              Manage routines
            </button>
          </div>
          {routines.length > 0 && (
            <>
              <h3 className="choose-heading">Choose a routine</h3>
              <RoutineRows
                routines={routines}
                onView={(r) => {
                  setOptions(false)
                  setToday(r)
                }}
                choice={routine.id}
              />
            </>
          )}
        </Modal>
      )}
    </section>
  )
}

function dayAt(date: Date, offset = 0) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)
}
const shortMonth = (d: Date) => d.toLocaleDateString('en-US', { month: 'short' })
const longDate = (d: Date) =>
  d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

function ThisWeek({ now }: { now: Date }) {
  const { history, user, config, nav } = useGainki()
  const [week, setWeek] = useState(0)
  const [showDay, setShowDay] = useState<Date>()
  const today = dayAt(now)
  const first = dayAt(now, week * 7 - ((now.getDay() + (config('home').weekStarts === 'mon' ? 6 : 0)) % 7))
  const last = dayAt(first, 6)
  const days = Array.from({ length: 7 }, (_, i) => dayAt(first, i))
  const sessions = history.filter((w) => w.startedAt >= +first && w.startedAt < +dayAt(first, 7))
  const dayWork = (d: Date) => sessions.filter((w) => +dayAt(new Date(w.startedAt)) === +d)
  const mins = Math.floor(sessions.reduce((a, w) => a + w.duration, 0) / 60)
  const weight = Math.round(sessions.reduce((a, w) => a + volume(w), 0))
  return (
    <section className="panel dash-panel week-panel">
      <div className="dash-title">
        <h2>{week ? 'Weekly activity' : 'This week'}</h2>
        <div className="row week-controls">
          <button aria-label="Previous week" onClick={() => setWeek((w) => w - 1)}>
            <ChevronLeft size={17} />
          </button>
          <button className="week-range" onClick={() => setWeek(0)} title="Jump to this week">
            {shortMonth(first)} {first.getDate()} –{' '}
            {shortMonth(last) !== shortMonth(first) ? shortMonth(last) + ' ' : ''}
            {last.getDate()}
          </button>
          <button aria-label="Next week" disabled={week === 0} onClick={() => setWeek((w) => w + 1)}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="dash-calendar">
        {days.map((date) => {
          const complete = dayWork(date).length > 0
          return (
            <button
              key={+date}
              className={'day' + (+today === +date ? ' today' : '') + (complete ? ' trained' : '')}
              onClick={() => setShowDay(date)}
              aria-label={longDate(date) + (complete ? ', completed' : '')}
            >
              <span>{date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
              <strong>{complete ? <Check size={19} /> : date.getDate()}</strong>
            </button>
          )
        })}
      </div>
      <div className="week-stats">
        <div>
          <span>
            <Dumbbell />
            Workouts
          </span>
          <b>
            {sessions.length}
            <small className="goal"> / {user.goal}</small>
          </b>
        </div>
        <div>
          <span>
            <Timer />
            Duration
          </span>
          <b>
            {mins >= 60 && (
              <>
                {Math.floor(mins / 60)}
                <small>h </small>
              </>
            )}
            {mins % 60}
            <small>m</small>
          </b>
        </div>
        <div>
          <span>
            <Weight />
            Volume
          </span>
          <b>
            {weight.toLocaleString('en-US')}
            <small> kg</small>
          </b>
        </div>
      </div>
      {showDay && (
        <Modal title={longDate(showDay)} onClose={() => setShowDay(undefined)}>
          {dayWork(showDay).length ? (
            <RecentRows workouts={dayWork(showDay)} />
          ) : (
            <div className="empty-day">
              <CalendarDays size={28} />
              <p>{showDay > today ? 'This date is ahead of today.' : 'No workouts recorded.'}</p>
              <button className="btn" onClick={() => nav(showDay < today ? 'history' : 'workout')}>
                {showDay < today ? 'View history' : 'Go to workout'}
              </button>
            </div>
          )}
        </Modal>
      )}
    </section>
  )
}

function RecentRows({ workouts }: { workouts: Workout[] }) {
  const { viewWorkout } = useGainki()
  return (
    <div className="recent-list">
      {workouts.map((w) => (
        <button key={w.id} className="recent-item" onClick={() => viewWorkout(w.id)}>
          <span className="ri-title">
            <span className="ri-icon">
              <Dumbbell size={19} />
            </span>
            <b>{w.name}</b>
          </span>
          <span className="ri-date">
            {new Date(w.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
          <span>
            <Clock3 size={15} />
            {duration(w.duration)}
          </span>
          <span>
            <Layers size={15} />
            {w.exercises.reduce((a, e) => a + e.sets.length, 0)} sets
          </span>
          <span>
            <Weight size={15} />
            {volume(w).toLocaleString('en-US')} kg
          </span>
          <ChevronRight className="ri-arrow" size={18} />
        </button>
      ))}
    </div>
  )
}
function ViewAll({ to }: { to: 'history' | 'routines' }) {
  const { nav } = useGainki()
  return (
    <button
      className="view-all"
      onClick={() => nav(to)}
      aria-label={'View all ' + (to === 'history' ? 'workouts' : 'routines')}
    >
      View all <ArrowRight size={16} />
    </button>
  )
}

export function Home({ viewRoutine, setToday }: Props) {
  const { config, routines, nav, history } = useGainki()
  const c = config('home')
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  const parts: Record<string, React.ReactNode> = {
    hero: <Hero viewRoutine={viewRoutine} setToday={setToday} />,
    week: <ThisWeek now={now} />,
    routines: (
      <section className="panel dash-panel my-routines">
        <div className="dash-title">
          <h2>My routines</h2>
          <ViewAll to="routines" />
        </div>
        {routines.length ? (
          <RoutineRows routines={routines.slice(0, 3)} onView={viewRoutine} />
        ) : (
          <button className="btn" onClick={() => nav('routines')}>
            <Plus size={16} />
            Create a routine
          </button>
        )}
      </section>
    ),
    recent: (
      <section className="panel dash-panel recent">
        <div className="dash-title">
          <h2>Recent workouts</h2>
          <ViewAll to="history" />
        </div>
        {history.length ? (
          <RecentRows workouts={history.slice(0, 3)} />
        ) : (
          <p className="muted">Completed workouts will appear here.</p>
        )}
      </section>
    ),
  }
  const visible = c.order.filter((k) => c.visible[k])
  return (
    <div className={'home home-' + c.density}>
      <Greeting date={now} />
      <div className="dashboard">
        {visible.map((k) => (
          <div className={'block-' + k} key={k}>
            {parts[k]}
          </div>
        ))}
      </div>
      {!visible.length && (
        <button className="btn primary" onClick={() => nav('workout')}>
          Go to workout
          <ArrowRight size={16} />
        </button>
      )}
    </div>
  )
}
