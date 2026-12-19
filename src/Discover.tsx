import { useState, type ReactNode } from 'react'
import {
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Eye,
  EyeOff,
  ListFilter,
  Play,
  Plus,
  Search,
  Trophy,
  X,
} from 'lucide-react'
import { useGainki } from './context'
import { CustomizeButton, Modal } from './ui'
import { exercises, equipment, muscles, getExercise } from './exercises'
import type { Config, Scope } from './preferences'
import { formatSet } from './workoutModel'
import './discover.css'

import AnatomyViewer from './AnatomyViewer'

const library = [...exercises].sort((a, b) => a.name.localeCompare(b.name))
const keywords: Record<string, string> = {
  'push-up': 'pushup press up',
  'pull-up': 'pullup',
  'chin-up': 'chinup',
  'leg-curl': 'hamstring curl',
  'romanian-deadlift': 'rdl',
  'overhead-press': 'ohp military press',
  'lat-pulldown': 'lat pull down',
  'face-pull': 'rear delt',
  'triceps-pushdown': 'tricep push down',
  'skull-crusher': 'skull crusher',
  'hip-thrust': 'hip bridge',
  'split-squat': 'rear foot elevated',
  'barbell-row': 'bent over row',
}
function clean(s: string) {
  return s.toLowerCase().replace(/[-\s]+/g, '')
}
const searchIndex = new Map(
  library.map((ex) => [
    ex.id,
    clean([ex.name, ex.equipment, ex.muscle, ...ex.secondary, keywords[ex.id]].join('|')),
  ]),
)
const countLabel = (n: number) => (n === 1 ? '1 exercise' : n + ' exercises')

function useFilters() {
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [gear, setGear] = useState('')
  const terms = query.toLowerCase().split(/\s+/).map(clean)
  const items = library.filter(
    (ex) =>
      (!gear || gear === ex.equipment) &&
      (!muscle || muscle === ex.muscle || ex.secondary.includes(muscle)) &&
      terms.every((term) => searchIndex.get(ex.id)?.includes(term)),
  )
  // Surface the selected prime mover first, while retaining compound exercises.
  if (muscle) items.sort((a, b) => Number(b.muscle === muscle) - Number(a.muscle === muscle))
  const clear = () => {
    setQuery('')
    setGear('')
    setMuscle('')
  }
  return {
    query,
    setQuery,
    muscle,
    setMuscle,
    gear,
    setGear,
    items,
    clear,
    filtered: Boolean(query || muscle || gear),
  }
}
type Filters = ReturnType<typeof useFilters>

function SearchBox({ filters: f }: { filters: Filters }) {
  return (
    <div className="gd-search">
      <Search size={18} />
      <input
        type="text"
        aria-label="Search exercises"
        placeholder="Search exercises"
        value={f.query}
        onChange={(event) => f.setQuery(event.target.value)}
      />
      {f.query && (
        <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => f.setQuery('')}>
          <X size={16} />
        </button>
      )}
    </div>
  )
}
function FiltersRow({ filters: f }: { filters: Filters }) {
  return (
    <div className="gd-filters">
      <select
        aria-label="Muscle group"
        value={f.muscle}
        onChange={(event) => f.setMuscle(event.target.value)}
      >
        <option value="">All muscles</option>
        {muscles.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <select aria-label="Equipment type" value={f.gear} onChange={(event) => f.setGear(event.target.value)}>
        <option value="">All equipment</option>
        {equipment.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </div>
  )
}

type ExerciseListProps = {
  filters: Filters
  expanded?: boolean
  selected?: string[]
  toggle?: (id: string) => void
}
function ExerciseList({ filters: f, expanded, selected, toggle }: ExerciseListProps) {
  const { viewExercise } = useGainki()
  return (
    <div className="gd-matches">
      <div className="gd-count">
        <span role="status">
          {[f.gear, f.muscle, countLabel(f.items.length)].filter(Boolean).join(' · ')}
        </span>
        {f.filtered && (
          <button onClick={f.clear} type="button">
            Clear all
          </button>
        )}
      </div>
      {!f.items.length ? (
        <div className="gd-empty">
          <ListFilter size={28} />
          <strong>No matching exercises</strong>
          <button type="button" onClick={f.clear}>
            Reset search and filters
          </button>
        </div>
      ) : (
        <div className="gd-list">
          {f.items.map((ex) => {
            const chosen = selected?.includes(ex.id)
            return (
              <button
                type="button"
                className="gd-result"
                key={ex.id}
                aria-pressed={toggle ? chosen : undefined}
                onClick={() => (toggle ? toggle(ex.id) : viewExercise(ex.id))}
              >
                {!toggle && <Gear equipment={ex.equipment} />}
                <span className="gd-item">
                  <strong>{ex.name}</strong>
                  <span>
                    {ex.muscle} · {ex.equipment}
                  </span>
                  {expanded && ex.secondary.length > 0 && (
                    <span>Also works {ex.secondary.map((m) => m.toLowerCase()).join(', ')}</span>
                  )}
                </span>
                {toggle ? (
                  <span className="gd-select">{chosen ? <Check size={17} /> : <Plus size={17} />}</span>
                ) : (
                  <ChevronRight size={18} />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function EquipmentChooser({ filters: f }: { filters: Filters }) {
  return f.gear ? (
    <div className="gd-chosen panel">
      <Gear equipment={f.gear} />
      <h2>{f.gear}</h2>
      <button type="button" className="btn ghost" onClick={() => f.setGear('')}>
        Change
      </button>
    </div>
  ) : (
    <div className="gd-equipment" aria-label="Choose equipment">
      {equipment.map((name) => (
        <button type="button" key={name} className="panel" onClick={() => f.setGear(name)}>
          <Gear equipment={name} />
          <strong>{name}</strong>
          <span>{countLabel(library.filter((e) => e.equipment === name).length)}</span>
        </button>
      ))}
    </div>
  )
}

function Sections({
  config,
  children,
  wrapper,
}: {
  config: Config
  children: Record<string, ReactNode>
  wrapper: string
}) {
  const [more, setMore] = useState(false)
  const hasHidden = config.order.some((id) => !config.visible[id])
  return (
    <>
      {hasHidden && (
        <button type="button" className="gd-more" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? <EyeOff size={16} /> : <Eye size={16} />}
          {more ? 'Hide extra sections' : 'Show hidden sections'}
        </button>
      )}
      <div className={wrapper}>
        {config.order
          .filter((id) => config.visible[id] || more)
          .map((id) => (
            <div className={'gd-block gd-block-' + id} key={id}>
              {children[id]}
            </div>
          ))}
      </div>
    </>
  )
}

const modes = [
  { id: 'library', label: 'Library', Icon: BookOpen },
  { id: 'anatomy', label: '3D anatomy', Icon: Box },
  { id: 'equipment', label: 'Equipment', Icon: Dumbbell },
] as const

export function Discover() {
  const { config, active } = useGainki()
  const scope = { workoutId: active?.id, routineId: active?.routineId }
  const cfg = config('discover', scope)
  return <Discovery key={cfg.view} cfg={cfg} actions={<CustomizeButton section="discover" scope={scope} />} />
}
function Discovery({ cfg, actions }: { cfg: Config; actions: ReactNode }) {
  const [view, setView] = useState(cfg.view)
  const f = useFilters()
  return (
    <div className={'gd gd-' + cfg.density}>
      <div className="page-heading">
        <h1>Discover</h1>
        {actions}
      </div>
      <div role="group" aria-label="Discover view" className="gd-tabs">
        {modes.map(({ id, label, Icon }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      {view === 'equipment' && <EquipmentChooser filters={f} />}
      <div className={view === 'anatomy' ? 'gd-split' : ''}>
        {view === 'anatomy' && (
          <section className="gd-human panel">
            <h2>Select a muscle</h2>
            <AnatomyViewer
              selected={f.muscle}
              onSelect={(muscle) => f.setMuscle(muscle === f.muscle ? '' : muscle)}
            />
          </section>
        )}
        <div className="panel gd-library">
          <Sections config={cfg} wrapper="gd-fields">
            {{
              search: <SearchBox filters={f} />,
              filters: <FiltersRow filters={f} />,
              results: <ExerciseList filters={f} expanded={cfg.expanded} />,
            }}
          </Sections>
        </div>
      </div>
    </div>
  )
}

export function ExercisePicker({
  onPick,
  onClose,
}: {
  onPick: (ids: string[]) => void
  onClose: () => void
}) {
  const [selected, setSelected] = useState<string[]>([])
  const f = useFilters()
  const toggle = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  return (
    <Modal
      title="Add exercises"
      onClose={onClose}
      className="gd-picker"
      footer={
        <button
          className="btn primary"
          type="button"
          disabled={!selected.length}
          onClick={() => {
            onPick(selected)
            onClose()
          }}
        >
          <Plus size={17} />
          {selected.length ? 'Add ' + countLabel(selected.length) : 'Add exercises'}
        </button>
      }
    >
      <div className="gd gd-compact">
        <div className="gd-fields">
          <SearchBox filters={f} />
          <FiltersRow filters={f} />
          {selected.length > 0 && (
            <div className="gd-picked">
              {selected.map((id) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => toggle(id)}
                  aria-label={'Remove ' + getExercise(id).name}
                >
                  {getExercise(id).name}
                  <X size={13} />
                </button>
              ))}
            </div>
          )}
        </div>
        <ExerciseList filters={f} selected={selected} toggle={toggle} />
      </div>
    </Modal>
  )
}

export function ExerciseDetail({
  id,
  scope: context,
  onClose,
}: {
  id: string
  scope?: Scope
  onClose: () => void
}) {
  const { active, config, history, addExercises } = useGainki()
  const ex = getExercise(id)
  const scope = {
    type: ex.type,
    exerciseId: id,
    ...(context ?? { routineId: active?.routineId, workoutId: active?.id }),
  }
  const cfg = config('detail', scope)
  const sessions = history
    .map((w) => ({
      id: w.id,
      date:
        new Date(w.startedAt).toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }) + (w.sample ? ' · Sample' : ''),
      sets: w.exercises
        .filter((item) => item.exerciseId === id)
        .flatMap((item) => item.sets.filter((set) => set.done)),
    }))
    .filter((item) => item.sets.length)
  const all = sessions.flatMap((s) => s.sets)
  const best = all.reduce(
    (a, b) => (b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a),
    all[0],
  )
  const maxReps = all.reduce((max, set) => Math.max(max, set.reps), 0)
  const inWorkout = active?.exercises.some((item) => item.exerciseId === id)
  const historyList =
    sessions.length === 0 ? (
      <p className="muted">No completed sessions for this exercise yet.</p>
    ) : (
      sessions.map((session) => (
        <details key={session.id} open={cfg.expanded}>
          <summary>
            {session.date}
            <span>
              {session.sets.length} {session.sets.length === 1 ? 'set' : 'sets'}
              <ChevronDown size={16} />
            </span>
          </summary>
          {session.sets.map((set, index) => (
            <div className="gd-set" key={set.id}>
              <span>Set {index + 1}</span>
              <strong>{formatSet(set)}</strong>
            </div>
          ))}
        </details>
      ))
    )
  return (
    <Modal
      className="gd-detail"
      title={ex.name}
      onClose={onClose}
      actions={<CustomizeButton section="detail" scope={scope} />}
      footer={
        <button
          className="btn primary"
          type="button"
          onClick={() => {
            onClose()
            addExercises([id])
          }}
        >
          {active ? <Plus size={17} /> : <Play size={16} fill="currentColor" />}
          {active ? (inWorkout ? 'Add again to workout' : 'Add to workout') : 'Start workout'}
        </button>
      }
    >
      <div className={'gd gd-' + cfg.density}>
        <Sections config={cfg} wrapper="gd-details">
          {{
            targets: (
              <div className="gd-targets">
                <Gear equipment={ex.equipment} />
                <dl>
                  <div>
                    <dt>Primary</dt>
                    <dd>{ex.muscle}</dd>
                  </div>
                  {ex.secondary.length > 0 && (
                    <div>
                      <dt>Secondary</dt>
                      <dd>{ex.secondary.join(', ')}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Equipment</dt>
                    <dd>{ex.equipment}</dd>
                  </div>
                </dl>
              </div>
            ),
            instructions: (
              <>
                <h2>How to perform</h2>
                <ol>
                  {ex.instructions.map((text, i) => (
                    <li key={i}>{text}</li>
                  ))}
                </ol>
              </>
            ),
            records: (
              <>
                <h2>Personal records</h2>
                {best ? (
                  <div className="gd-records">
                    <div>
                      <span>
                        <Trophy size={14} />
                        {best.weight ? 'Heaviest set' : 'Most reps'}
                      </span>
                      <strong>{formatSet(best)}</strong>
                    </div>
                    <div>
                      <span>{best.weight ? 'Most reps' : 'Total reps'}</span>
                      <strong>{best.weight ? maxReps : all.reduce((sum, s) => sum + s.reps, 0)}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="muted">Finish a workout with this exercise to set your first record.</p>
                )}
              </>
            ),
            history: (
              <>
                <h2>Previous sessions</h2>
                {historyList}
              </>
            ),
          }}
        </Sections>
      </div>
    </Modal>
  )
}
const ink = '#292a28'
const paper = '#fffaf3'

function Weights({ short = false }: { short?: boolean }) {
  const size = short ? 26 : 39
  return (
    <g>
      <rect x={6} y={43} width="108" height="6" rx="2" fill={paper} />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${60 + side * size} 46) scale(${side},1)`}>
          <rect x={-9} y={-21} width={11} height="42" rx="3" />
          <rect x={3} y={-17} width="7" height="34" rx="2" />
          <path d="M-5 -16v11M6 -13v7" stroke={paper} strokeWidth="1.5" />
          <path d="M2 -16v32" stroke={paper} strokeWidth="1" />
        </g>
      ))}
      <path d="M48 44v4m4 -4v4m4 -4v4m4 -4v4m4 -4v4m4 -4v4m4 -4v4" strokeWidth="1" />
    </g>
  )
}

// These small equipment illustrations are SVGs so they stay crisp on every screen.
const drawings: Record<string, ReactNode> = {
  Barbell: (
    <g transform="rotate(-24 60 46)">
      <Weights />
    </g>
  ),
  Dumbbell: (
    <g transform="rotate(-28 60 46)">
      <g transform="translate(-1 -4) scale(.64)">
        <Weights short />
      </g>
      <g transform="translate(43 37) scale(.64)">
        <Weights short />
      </g>
    </g>
  ),
  Kettlebell: (
    <g>
      <path d="M44 48 Q18 6 60 7 Q102 6 76 48 L68 43 Q86 16 60 17 Q34 16 52 43 Z" fillRule="evenodd" />
      <path d="M39 79 Q12 34 60 33 Q108 34 81 79 Q60 83 39 79 Z" />
      <path d="M39 55Q40 44 51 42 M42 23Q44 13 54 13" fill="none" stroke={paper} />
      <circle cx="60" cy="58" r="13" stroke={paper} strokeWidth="1.6" />
      <path d="M56 52v12m8 -12 -7 6 7 6" stroke={paper} fill="none" />
    </g>
  ),
  Cable: (
    <g>
      <path d="M20 78h57v4H20zM29 78V13q0 -5 5 -5h52v5H35v65z" />
      {[0, 1, 2, 3, 4].map((y) => (
        <rect key={y} x="40" y={41 + y * 7} width="26" height="4" rx="1" />
      ))}
      <path d="M43 40V15M62 40V15M52 39V13H90V39" fill="none" />
      {[52, 85].map((x) => (
        <circle key={x} cx={x} cy="14" r="5" fill={paper} />
      ))}
      <path d="M90 39l-15 12m15 -12 15 12" fill="none" />
      <path d="M74 51h32" strokeWidth="6" />
      <circle cx="90" cy="38" r="3" />
    </g>
  ),
  Machine: (
    <g>
      <path d="M24 79h80v4H24zM30 78V18l7 -4v64zM74 78V55h6v23z" />
      {[0, 1, 2, 3].map((y) => (
        <rect key={y} x="11" y={43 + y * 8} width="15" height="5" rx="1" />
      ))}
      <path d="M18 42V14H56L95 45" fill="none" />
      <path d="M39 17H60L94 45" strokeWidth="5" fill="none" />
      <path d="M40 43H59L69 76" strokeWidth="5" fill="none" />
      <rect x="55" y="23" width="10" height="34" rx="4" transform="rotate(-11 60 40)" />
      <rect x="66" y="53" width="28" height="7" rx="2" />
      <path d="M92 44H104" strokeWidth="6" />
      <circle cx="59" cy="15" r="5" fill={paper} />
    </g>
  ),
  Bodyweight: (
    <g>
      <path d="M9 74H111M19 72L15 64L54 43L85 33L78 68H88" fill="none" strokeWidth="5" />
      <path d="M25 59L51 39Q72 23 85 25Q96 29 91 38L59 48L24 63Z" />
      <circle cx="102" cy="36" r="8" />
      <path d="M86 34L75 46L78 68H88" stroke={paper} strokeWidth="8" fill="none" />
      <path d="M86 34L75 46L78 68H88" strokeWidth="5" fill="none" />
    </g>
  ),
  Band: (
    <g transform="rotate(-28 60 46)">
      <rect x="11" y="23" width="99" height="49" rx="24.5" fill="none" strokeWidth="10" />
      <rect x="11" y="23" width="99" height="49" rx="24.5" fill="none" stroke={paper} strokeWidth="1.5" />
      <rect x="40" y="16" width="29" height="14" rx="1" />
      <path d="M45 23h18" stroke={paper} />
    </g>
  ),
  'Pull-up bar': (
    <g>
      <path d="M14 31 34 21H86L106 31M37 18v53M83 18v53" strokeWidth="6" fill="none" />
      <path d="M35 64H85M35 51H85M35 38H85" fill="none" />
      <path d="M28 75h19m26 0h19" strokeWidth="6" />
    </g>
  ),
}
function Gear({ equipment }: { equipment: string }) {
  return (
    <svg
      viewBox="0 0 120 92"
      className="gd-gear"
      aria-hidden="true"
      fill={ink}
      stroke={ink}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    >
      <circle cx="65" cy="43" r="36" fill="#f3d9cd" stroke="none" />
      {drawings[equipment] ?? drawings.Barbell}
    </svg>
  )
}
