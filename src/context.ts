import { createContext, useContext } from 'react'
import type { Gainki, Workout } from './types'
export const GainkiContext = createContext<Gainki | null>(null)
export function useGainki() {
  return useContext(GainkiContext)!
}
export function uid() {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)
}
export function volume(w: Workout) {
  return w.exercises.flatMap((e) => e.sets).reduce((sum, s) => (s.done ? sum + s.weight * s.reps : sum), 0)
}
export function duration(seconds: number) {
  return seconds >= 3600
    ? Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm'
    : Math.max(1, Math.floor(seconds / 60)) + ' min'
}
