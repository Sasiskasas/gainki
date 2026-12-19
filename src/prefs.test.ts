import { describe, expect, it } from 'vitest'
import {
  clearSection,
  clearWorkout,
  isPreferences,
  layers,
  overrideSetting,
  presetConfig,
  resetTarget,
  resolveConfig,
  sections,
  selectPreset,
  validNav,
  type Preferences,
  type Scope,
  type Section,
} from './preferences'

const scope: Scope = { type: 'Weighted', exerciseId: 'bench-press', routineId: 'push', workoutId: 'a1' }
describe('Gainki preferences', () => {
  it('resolves every preset independently for all ten sections', () => {
    const ids = Object.keys(sections) as Section[]
    expect(ids).toHaveLength(10)
    for (const id of ids)
      for (const preset of ['compact', 'standard', 'advanced', 'custom'] as const) {
        const prefs = selectPreset({}, 'global', id, preset)
        const config = resolveConfig(prefs, id)
        expect(config.preset).toBe(preset)
        if (id === 'nav') expect(validNav(config)).toBe(true)
        if (preset !== 'custom') expect(config).toEqual(presetConfig(id, preset))
        expect(isPreferences(JSON.parse(JSON.stringify(prefs)))).toBe(true)
        for (const other of ids.filter((key) => key !== id)) {
          expect(resolveConfig(prefs, other)).toEqual(resolveConfig({}, other))
        }
      }
  })
  it('resolves six levels and removes only temporary settings at completion', () => {
    let p: Preferences = {}
    const keys = layers(scope)
    const increments = [5, 2, 1.25, 1, 0.5]
    expect(resolveConfig(p, 'card', scope).increment).toBe(2.5)
    keys.forEach((key, i) => {
      p = overrideSetting(p, key, 'card', 'increment', increments[i])
      expect(resolveConfig(p, 'card', scope).increment).toBe(increments[i])
    })
    p = overrideSetting(p, 'workout:a1', 'workout', 'mode', 'focus')
    p = clearWorkout(p, 'a1')
    expect(resolveConfig(p, 'card', scope).increment).toBe(1)
    expect(resolveConfig(p, 'workout', scope).mode).toBe('overview')
    for (let i = keys.length - 2; i > 0; i--) {
      p = clearSection(p, keys[i], 'card')
      expect(resolveConfig(p, 'card', scope).increment).toBe(increments[i - 1])
    }
  })
  it('keeps individual settings sparse even when a global preset changes', () => {
    const p = overrideSetting({}, 'exercise:bench-press', 'card', 'visible.weight', false)
    const next = selectPreset(p, 'global', 'card', 'advanced')
    expect(next['exercise:bench-press']?.card).toEqual({ preset: 'custom', visible: { weight: false } })
    const config = resolveConfig(next, 'card', scope)
    expect(config.visible.weight).toBe(false)
    expect(config.visible.rpe).toBe(true)
    expect(config.preset).toBe('custom')
    expect(config.density).toBe('spacious')
    const restored = overrideSetting(next, 'exercise:bench-press', 'card', 'visible.weight', undefined)
    expect(resolveConfig(restored, 'card', scope)).toEqual(presetConfig('card', 'advanced'))
    expect(resolveConfig(next, 'card', scope).visible.weight).toBe(false)
  })
  it('restores per-setting inheritance without erasing sibling overrides', () => {
    let p = selectPreset({}, 'global', 'card', 'compact')
    p = selectPreset(p, 'type:Weighted', 'card', 'advanced')
    p = overrideSetting(p, 'type:Weighted', 'card', 'visible.rpe', undefined)
    p = overrideSetting(p, 'type:Weighted', 'card', 'input', undefined)
    p = overrideSetting(p, 'type:Weighted', 'card', 'increment', 1)
    let config = resolveConfig(p, 'card', scope)
    expect(config.input).toBe('keyboard')
    expect(config.density).toBe('spacious')
    expect(config.visible.rpe).toBe(false)
    expect(config.visible.previous).toBe(true)
    expect(config.increment).toBe(1)
    expect(config.preset).toBe('custom')
    p = selectPreset(p, 'global', 'card', 'standard')
    config = resolveConfig(p, 'card', scope)
    expect(config.input).toBe('both')
    expect(config.increment).toBe(1)
    expect(resetTarget(p, 'card', scope)).toBe('advanced')
    p = selectPreset(p, 'type:Weighted', 'card', resetTarget(p, 'card', scope))
    expect(resolveConfig(p, 'card', scope)).toEqual(presetConfig('card', 'advanced'))
  })
  it('preserves order independently from visibility and keeps 3–5 primary destinations', () => {
    let p = selectPreset({}, 'global', 'nav', 'compact')
    const order = [...resolveConfig(p, 'nav').order].reverse()
    p = overrideSetting(p, 'global', 'nav', 'order', order)
    expect(resolveConfig(p, 'nav').order).toEqual(order)
    expect(isPreferences(overrideSetting(p, 'global', 'nav', 'visible.home', false))).toBe(false)
    expect(isPreferences(overrideSetting({}, 'global', 'nav', 'visible.routines', true))).toBe(false)
    p = overrideSetting(p, 'global', 'nav', 'visible.routines', true)
    expect(isPreferences(p)).toBe(true)
    p = overrideSetting(p, 'global', 'nav', 'order', undefined)
    expect(resolveConfig(p, 'nav').visible.routines).toBe(true)
    expect(resolveConfig(p, 'nav').order).not.toEqual(order)
  })
  it('rejects invalid patches when importing backups', () => {
    for (const value of [
      null,
      [],
      'anything',
      { missing: {} },
      { global: { card: { increment: 0 } } },
      { global: { missing: {} } },
      { global: { timer: { seconds: -1 } } },
      { global: { card: { visible: { rpe: 'true' } } } },
      { global: { card: { visible: { unknown: true } } } },
      { global: { nav: { order: ['home', 'home', 'discover'] } } },
      { global: { timer: { mode: 'focus' } } },
      { global: { workout: { haptics: 1 } } },
      { global: { home: { order: ['hero', 'hero', 'routines', 'recent'] } } },
      JSON.parse('{"global":{"__proto__":{}}}'),
    ])
      expect(isPreferences(value)).toBe(false)
  })
})
