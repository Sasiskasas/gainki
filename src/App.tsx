import { lazy, Suspense, useState, useEffect, useRef, type SetStateAction } from 'react'
import { GainkiContext, uid } from './context'
import type { Data, Destination, Gainki, Routine, Workout } from './types'
import { resolveConfig, clearWorkout, type Scope, type Section } from './preferences'
import { storageKey, initialData, readData, exportData, begin, prepareExercise, plannedSet } from './data'
import { Modal } from './ui'
import { Shell } from './Shell'
import { Home } from './Home'
import { Routines, RoutineEditor, RoutineDetail } from './Routines'
import { Settings, Customizer } from './Settings'
import { History, Progress, WorkoutDetail } from './History'
import { WorkoutTracker, Summary, WorkoutClock } from './Workout'

const Discover = lazy(() => import('./Discover').then((m) => ({ default: m.Discover })))
const ExercisePicker = lazy(() => import('./Discover').then((m) => ({ default: m.ExercisePicker })))
const ExerciseDetail = lazy(() => import('./Discover').then((m) => ({ default: m.ExerciseDetail })))

function route(): Destination {
  const page = location.hash.slice(1)
  if (
    page === 'workout' ||
    page === 'discover' ||
    page === 'history' ||
    page === 'progress' ||
    page === 'routines' ||
    page === 'settings'
  )
    return page
  return 'home'
}
function apply<T>(p: SetStateAction<T>, before: T) {
  return typeof p === 'function' ? (p as (prev: T) => T)(before) : p
}
function load() {
  try {
    const raw = localStorage.getItem(storageKey)
    return { data: raw ? readData(raw) : initialData(), invalid: false }
  } catch {
    return { data: initialData(), invalid: true }
  }
}
function App() {
  const [initial] = useState(load)
  const [data, setData] = useState<Data>(initial.data)
  const [noSave, setNoSave] = useState(initial.invalid)
  const [saveError, setSaveError] = useState(false)
  const [page, setPage] = useState<Destination>(route)
  const [edit, setEdit] = useState<{ section: Section; scope?: Scope }>()
  const [draft, setDraft] = useState<Routine>()
  const [routine, setRoutine] = useState<Routine>()
  const [picker, setPicker] = useState<(ids: string[]) => void>()
  const [exercise, setExercise] = useState<{ id: string; scope?: Scope }>()
  const [past, setPast] = useState<string>()
  const [summary, setSummary] = useState<Workout>()
  const [message, setMessage] = useState('')
  const timer = useRef<number>(undefined)
  const { active, prefs, routines, history } = data
  const pastWorkout = history.find((w) => w.id === past)
  function toast(text: string) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 3000)
  }
  useEffect(() => {
    if (noSave) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
      setSaveError(false)
    } catch {
      setSaveError(true)
    }
  }, [data, noSave])
  function closeSummary() {
    if (summary) setData((d) => ({ ...d, prefs: clearWorkout(d.prefs, summary.id) }))
    setSummary(undefined)
  }
  function closeAll() {
    setEdit(undefined)
    setDraft(undefined)
    setRoutine(undefined)
    setPicker(undefined)
    setExercise(undefined)
    setPast(undefined)
    closeSummary()
  }
  function navigate(p: Destination) {
    closeAll()
    if (page !== p) window.history.pushState(null, '', '#' + p)
    setPage(p)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const back = () => {
      closeAll()
      setPage(route())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', back)
    return () => window.removeEventListener('hashchange', back)
  })
  function startWorkout(from?: Routine | Workout | string[]) {
    if (active) toast('Finish or discard your current workout first.')
    else setData((d) => ({ ...d, active: begin(d, from) }))
    navigate('workout')
  }
  function addExercises(ids: string[]) {
    if (!ids.length) return
    if (!active) return startWorkout(ids)
    setData((d) =>
      d.active
        ? {
            ...d,
            active: {
              ...d.active,
              exercises: [...d.active.exercises, ...ids.map((id) => prepareExercise(d, d.active!, id))],
            },
          }
        : d,
    )
    navigate('workout')
    toast(ids.length === 1 ? 'Exercise added' : ids.length + ' exercises added')
  }
  function saveRoutine(w: Workout) {
    setPast(undefined)
    closeSummary()
    setDraft({
      id: uid(),
      name: w.name,
      minutes: Math.max(1, Math.round(w.duration / 60)),
      art: '0',
      exercises: w.exercises.map((e) => ({
        id: uid(),
        exerciseId: e.exerciseId,
        notes: e.notes,
        sets: e.sets.map((s) => plannedSet(s.weight, s.reps)),
      })),
    })
  }
  function setToday(r: Routine) {
    setData((d) => ({ ...d, todayId: r.id }))
    setRoutine(undefined)
    navigate('home')
  }
  function saveDraft(r: Routine) {
    setData((d) => ({
      ...d,
      routines: d.routines.some((x) => x.id === r.id)
        ? d.routines.map((x) => (x.id === r.id ? r : x))
        : [...d.routines, r],
      todayId: d.todayId || r.id,
    }))
    setDraft(undefined)
    setRoutine(r)
  }
  function deleteRoutine(r: Routine) {
    setData((d) => {
      const list = d.routines.filter((x) => x.id !== r.id)
      const prefs = { ...d.prefs }
      if (d.active?.routineId !== r.id) delete prefs['routine:' + r.id]
      return { ...d, prefs, routines: list, todayId: d.todayId === r.id ? (list[0]?.id ?? '') : d.todayId }
    })
    setRoutine(undefined)
    setDraft(undefined)
    toast('Routine deleted')
  }
  const api: Gainki = {
    ...data,
    nav: navigate,
    toast,
    startWorkout,
    addExercises,
    saveRoutine,
    config: (section, scope) => resolveConfig(prefs, section, scope),
    customize: (section, scope) => setEdit({ section, scope }),
    setPrefs: (p) => setData((d) => ({ ...d, prefs: apply(p, d.prefs) })),
    setUser: (p) => setData((d) => ({ ...d, user: apply(p, d.user) })),
    updateActive: (p) => setData((d) => (d.active ? { ...d, active: apply(p, d.active) } : d)),
    pickExercises: (onPick) => setPicker(() => onPick ?? addExercises),
    finishWorkout: (w) => {
      setData((d) => ({ ...d, active: null, history: [w, ...d.history] }))
      navigate('home')
      setSummary(w)
    },
    discardWorkout: () => {
      setData((d) => ({ ...d, active: null, prefs: active ? clearWorkout(d.prefs, active.id) : d.prefs }))
      navigate('home')
      toast('Workout discarded')
    },
    viewExercise: (id, scope) => setExercise({ id, scope }),
    viewWorkout: (id) => setPast(id),
    deleteWorkout: (id) => {
      setData((d) => ({ ...d, history: d.history.filter((w) => w.id !== id) }))
      setPast(undefined)
      toast('Workout deleted')
    },
    exportBackup: () => exportData(data),
    importBackup: async (file) => {
      let backup: Data
      try {
        backup = readData(await file.text())
      } catch {
        throw new Error('Choose a valid Gainki JSON backup. Your data is unchanged.')
      }
      localStorage.setItem(storageKey, JSON.stringify(backup))
      closeAll()
      setNoSave(false)
      setData(backup)
    },
    clearSamples: () => setData((d) => ({ ...d, history: d.history.filter((w) => !w.sample) })),
  }
  const pages = {
    home: <Home viewRoutine={setRoutine} setToday={setToday} />,
    settings: <Settings />,
    discover: <Discover />,
    progress: <Progress />,
    history: <History />,
    workout: active ? <WorkoutTracker /> : <Routines start viewRoutine={setRoutine} edit={setDraft} />,
    routines: <Routines viewRoutine={setRoutine} edit={setDraft} />,
  }
  return (
    <GainkiContext.Provider value={api}>
      {active && <WorkoutClock />}
      <Shell page={page}>
        {(saveError || noSave) && (
          <div className="storage-warning" role="alert">
            {noSave
              ? 'Saved data could not be opened. It has been preserved. Use Settings to restore a backup.'
              : 'Storage unavailable. Export a backup in Settings before closing this page.'}
          </div>
        )}
        <Suspense fallback={<div className="loading">Loading exercises…</div>}>{pages[page]}</Suspense>
      </Shell>
      {routine && !draft && (
        <RoutineDetail
          routine={routine}
          edit={setDraft}
          setToday={setToday}
          onClose={() => setRoutine(undefined)}
        />
      )}
      {draft && (
        <RoutineEditor
          key={draft.id}
          routine={draft}
          existing={routines.some((r) => r.id === draft.id)}
          save={saveDraft}
          remove={deleteRoutine}
          onClose={() => setDraft(undefined)}
        />
      )}
      {summary && <Summary workout={summary} onClose={closeSummary} />}
      {pastWorkout && <WorkoutDetail workout={pastWorkout} onClose={() => setPast(undefined)} />}
      {picker && (
        <Suspense
          fallback={
            <Modal title="Exercises" onClose={() => setPicker(undefined)}>
              Loading…
            </Modal>
          }
        >
          <ExercisePicker onPick={picker} onClose={() => setPicker(undefined)} />
        </Suspense>
      )}
      {exercise && (
        <Suspense
          fallback={
            <Modal title="Exercise" onClose={() => setExercise(undefined)}>
              Loading…
            </Modal>
          }
        >
          <ExerciseDetail {...exercise} onClose={() => setExercise(undefined)} />
        </Suspense>
      )}
      {edit && <Customizer {...edit} onClose={() => setEdit(undefined)} />}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </GainkiContext.Provider>
  )
}
export default App
