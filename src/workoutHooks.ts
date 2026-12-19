import { useEffect, useState } from 'react'

/** Only clock displays tick. All other workout controls are event-driven. */
export function useClock() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return now
}

export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return
    let disposed = false
    let pending = false
    let lock: WakeLockSentinel | undefined
    const acquire = async () => {
      if (pending || document.hidden || (lock && !lock.released)) return
      pending = true
      try {
        lock = await navigator.wakeLock.request('screen')
        if (disposed || document.hidden) await lock.release()
      } catch {
        // Device power-saving settings or permissions can prevent a wake lock.
      } finally {
        pending = false
      }
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release().catch(() => undefined)
    }
  }, [enabled])
}

export function vibrate(enabled: boolean, pattern: number | number[] = 25) {
  if (enabled) navigator.vibrate?.(pattern)
}
