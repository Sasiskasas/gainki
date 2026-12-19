import { useEffect, useRef, type ReactNode } from 'react'
import { X, SlidersHorizontal, TriangleAlert } from 'lucide-react'
import { useGainki } from './context'
import type { Section, Scope } from './preferences'
import { sections } from './preferences'

type ModalProps = {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
  wide?: boolean
  footer?: ReactNode
  actions?: ReactNode
}
export function Modal({ title, onClose, children, className = '', wide, footer, actions }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'modal ' + (wide ? 'wide ' : '') + className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose()
      }}
    >
      <div className="modal-body">
        <header className="modal-header">
          <h2>{title}</h2>
          {actions}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={21} />
          </button>
        </header>
        <div className="modal-content">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </dialog>
  )
}
export function CustomizeButton({ section, scope }: { section: Section; scope?: Scope }) {
  const { customize } = useGainki()
  const label = 'Customize ' + sections[section].label.toLowerCase()
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      title={label}
      onClick={() => customize(section, scope)}
    >
      <SlidersHorizontal size={18} />
    </button>
  )
}
export function Confirm({
  title,
  children,
  onClose,
  onConfirm,
  action,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  onConfirm: () => void
  action: string
}) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <div className="row end">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary" onClick={onConfirm}>
            {action}
          </button>
        </div>
      }
    >
      <div className="row">
        <TriangleAlert color="var(--accent)" size={24} />
        <div>{children}</div>
      </div>
    </Modal>
  )
}
