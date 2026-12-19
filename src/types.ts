import type { Config, Preferences, Scope, Section } from './preferences'
import type { SetStateAction } from 'react'

export type Destination = 'home' | 'workout' | 'discover' | 'progress' | 'history' | 'routines' | 'settings'
export type Exercise = {
  id: string
  name: string
  type: string
  muscle: string
  secondary: string[]
  equipment: string
  instructions: string[]
}
export type LoggedSet = {
  id: string
  weight: number
  reps: number
  rpe?: number
  done: boolean
  targetWeight?: number
  targetReps?: number
}
export type WorkoutExercise = {
  id: string
  exerciseId: string
  sets: LoggedSet[]
  notes: string
  collapsed?: boolean
}
export type Workout = {
  id: string
  name: string
  routineId?: string
  startedAt: number
  duration: number
  notes: string
  exercises: WorkoutExercise[]
  currentId?: string
  setId?: string
  rest?: { end: number; total: number; paused?: number; exerciseId?: string }
  sample?: boolean
}
export type Routine = { id: string; name: string; exercises: WorkoutExercise[]; minutes: number; art: string }
export type User = { name: string; goal: number }
export type Data = {
  prefs: Preferences
  routines: Routine[]
  active: Workout | null
  history: Workout[]
  user: User
  todayId: string
}
export interface Gainki extends Data {
  nav: (destination: Destination) => void
  config: (section: Section, scope?: Scope) => Config
  customize: (section: Section, scope?: Scope) => void
  setPrefs: (p: SetStateAction<Preferences>) => void
  setUser: (p: SetStateAction<User>) => void
  updateActive: (p: SetStateAction<Workout>) => void
  startWorkout: (from?: Routine | Workout | string[]) => void
  addExercises: (ids: string[]) => void
  pickExercises: (onPick?: (ids: string[]) => void) => void
  finishWorkout: (workout: Workout) => void
  discardWorkout: () => void
  viewExercise: (id: string, scope?: Scope) => void
  viewWorkout: (id: string) => void
  deleteWorkout: (id: string) => void
  saveRoutine: (workout: Workout) => void
  exportBackup: () => void
  importBackup: (file: File) => Promise<void>
  clearSamples: () => void
  toast: (message: string) => void
}
