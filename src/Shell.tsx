import { useState, type ReactNode } from 'react'
import {
  ChartNoAxesCombined,
  House,
  Dumbbell,
  Compass,
  History,
  MoreHorizontal,
  Settings2,
  Settings,
  ClipboardList,
  ChevronsUpDown,
  ChevronRight,
  Play,
} from 'lucide-react'
import type { Destination } from './types'
import { useGainki } from './context'
import { Modal } from './ui'
import { useClock } from './workoutHooks'
import { clock, remaining } from './workoutModel'

const destinations = {
  home: [House, 'Home'],
  workout: [Dumbbell, 'Workout'],
  discover: [Compass, 'Discover'],
  progress: [ChartNoAxesCombined, 'Progress'],
  history: [History, 'History'],
  routines: [ClipboardList, 'Routines'],
  settings: [Settings, 'Settings'],
} as const

function Resume() {
  const { active, nav } = useGainki()
  const now = useClock()
  if (!active) return null
  const rest = active.rest && remaining(active.rest, now)
  return (
    <button className="resume" onClick={() => nav('workout')}>
      <Play size={15} fill="currentColor" />
      <b>Resume workout</b>
      <span>{rest ? 'Rest ' + clock(rest) : clock((now - active.startedAt) / 1000)}</span>
    </button>
  )
}

export function Wordmark() {
  const { nav } = useGainki()
  return (
    <button aria-label="Gainki home" className="wordmark" onClick={() => nav('home')}>
      <img src="/mark.svg" alt="" />
      <span>gainki</span>
    </button>
  )
}

export function Shell({ page, children }: { page: Destination; children: ReactNode }) {
  const [more, setMore] = useState(false)
  const { config, nav, customize, user, active, history } = useGainki()
  const c = config('nav')
  function profile() {
    nav('settings')
    requestAnimationFrame(() => document.getElementById('user-profile')?.scrollIntoView({ block: 'nearest' }))
  }
  const ids = c.order as Destination[]
  const hidden = ids.filter((id) => !c.visible[id])
  function link(id: Destination, expanded = false) {
    const [Icon, title] = destinations[id]
    return (
      <button
        key={id}
        className="nav-item"
        title={title}
        aria-current={page === id ? 'page' : undefined}
        aria-label={title}
        onClick={() => {
          setMore(false)
          nav(id)
        }}
      >
        <Icon size={21} />
        {(expanded || c.navLabels) && <span>{title}</span>}
        {active && id === 'workout' && <i />}
        {expanded && <ChevronRight size={17} className="push-right" />}
      </button>
    )
  }
  return (
    <div
      className={
        'shell nav-' +
        c.density +
        (c.navLabels ? '' : ' nav-icons') +
        (active && page !== 'workout' ? ' has-resume' : '')
      }
    >
      <aside className="sidebar">
        <Wordmark />
        <nav aria-label="Primary">
          {ids.filter((id) => c.visible[id]).map((id) => link(id))}
          <button
            className="nav-item"
            aria-label="More"
            title="More"
            onClick={() => setMore(true)}
            aria-current={hidden.includes(page) ? 'page' : undefined}
          >
            <MoreHorizontal size={21} />
            {c.navLabels && <span>More</span>}
          </button>
        </nav>
        <div className="sidebar-bottom">
          {link('settings')}
          <button className="profile-link" title="Profile settings" onClick={profile}>
            <img alt="" src="/art-3.webp" />
            <span>
              <b>{user.name}</b>
              <small>{history.some((w) => w.sample) ? 'Sample data' : 'View profile'}</small>
            </span>
            <ChevronsUpDown size={16} />
          </button>
        </div>
      </aside>
      <div className="mobile-header">
        <Wordmark />
        <button className="profile-mobile" aria-label="Profile settings" onClick={profile}>
          {history.some((w) => w.sample) && <small>Sample data</small>}
          <img alt="" src="/art-3.webp" />
        </button>
      </div>
      <main className="content">
        <div className="container">{children}</div>
      </main>
      {active && page !== 'workout' && <Resume />}
      {more && (
        <Modal title="More" className="more-menu" onClose={() => setMore(false)}>
          {hidden.map((id) => link(id, true))}
          {link('settings', true)}
          <button
            className="nav-item"
            onClick={() => {
              setMore(false)
              customize('nav')
            }}
          >
            <Settings2 size={21} />
            Customize navigation
            <ChevronRight size={17} className="push-right" />
          </button>
        </Modal>
      )}
    </div>
  )
}
