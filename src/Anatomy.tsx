import { useEffect, useRef, useState } from 'react'
import { Rotate3D } from 'lucide-react'
import { createRenderer } from './anatomyRenderer'
import './anatomy.css'

interface AnatomyProps {
  selected?: string
  onSelect?: (muscle: string) => void
  coverage?: Record<string, number>
}

function bestView(muscle?: string) {
  return muscle && ['Glutes', 'Back', 'Hamstrings', 'Calves', 'Triceps'].includes(muscle) ? Math.PI : 0
}

export default function Anatomy({ selected, onSelect, coverage }: AnatomyProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof createRenderer> | null>(null)
  const drag = useRef<{ x: number; y: number; angle: number; moved: boolean } | null>(null)
  const picked = useRef('')
  const [angle, setAngle] = useState(() => bestView(selected))
  const [hovered, setHovered] = useState('')
  const [dragging, setDragging] = useState(false)
  const back = Math.cos(angle) < 0
  const degrees = Math.round(((((angle * 180) / Math.PI) % 360) + 360) % 360)
  const [size, setSize] = useState(0)
  // Reveal the chosen muscle when selected from a chart or filter, but
  // preserve a hand-rotated view when tapping the model itself.
  useEffect(() => {
    if (selected && picked.current !== selected) setAngle(bestView(selected))
    picked.current = ''
  }, [selected])

  useEffect(() => {
    const instance = createRenderer(canvas.current!)
    viewer.current = instance
    const resize = new ResizeObserver(() => {
      instance.resize()
      setSize((v) => v + 1)
    })
    resize.observe(canvas.current!)
    return () => {
      resize.disconnect()
      instance.dispose()
      viewer.current = null
    }
  }, [])

  useEffect(() => {
    const frame = requestAnimationFrame(() => viewer.current?.draw(angle, selected, hovered, coverage))
    return () => cancelAnimationFrame(frame)
  }, [angle, selected, hovered, coverage, size])

  return (
    <section className="gk-anatomy" aria-label="Interactive anatomy">
      <div className="gk-anatomy-controls" role="group" aria-label="Body orientation">
        {['Front', 'Back'].map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={back === Boolean(index)}
            onClick={() => setAngle(index * Math.PI)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="gk-anatomy-model">
        <canvas
          ref={canvas}
          tabIndex={0}
          role="slider"
          aria-label="Rotate body"
          aria-valuetext={degrees + '°'}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={degrees}
          style={{ cursor: dragging ? 'grabbing' : hovered && onSelect ? 'pointer' : 'grab' }}
          onKeyDown={(e) => {
            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              const increment = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 1
              setAngle((v) => v + (increment * Math.PI) / 12)
            } else if (e.key === 'Home' || e.key === 'End') {
              e.preventDefault()
              setAngle(e.key === 'Home' ? 0 : 2 * Math.PI)
            }
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, angle, moved: false }
            setDragging(true)
          }}
          onPointerMove={(e) => {
            if (!e.isPrimary) return
            const start = drag.current
            if (!start) {
              if (e.pointerType === 'mouse') setHovered(viewer.current?.pick(e.clientX, e.clientY) || '')
              return
            }
            if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) start.moved = true
            if (start.moved) {
              setHovered('')
              setAngle(start.angle + ((e.clientX - start.x) * Math.PI) / (e.currentTarget.clientWidth * 0.6))
            }
          }}
          onPointerLeave={() => setHovered('')}
          onLostPointerCapture={() => {
            drag.current = null
            setDragging(false)
          }}
          onPointerUp={(e) => {
            if (e.isPrimary && drag.current && !drag.current.moved) {
              const group = viewer.current?.pick(e.clientX, e.clientY)
              if (group && onSelect) {
                picked.current = group
                onSelect(group)
              }
            }
          }}
        />
      </div>
      <div className="gk-anatomy-caption">
        {(hovered || selected) && <span>{hovered || selected}</span>}
        <Rotate3D size={16} />
        Drag to rotate
      </div>
    </section>
  )
}
