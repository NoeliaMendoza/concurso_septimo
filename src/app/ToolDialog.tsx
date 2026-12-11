import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function ToolDialog({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string
  onClose: () => void
  wide?: boolean
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => {
      element.close()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className="tool-dialog"
      data-wide={wide}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="tool-dialog-header">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="tool-button" aria-label="Cerrar ventana" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="tool-dialog-content">{children}</div>
    </dialog>
  )
}
