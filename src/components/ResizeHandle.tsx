import { useEffect, useRef } from 'react'

interface ResizeHandleProps {
  orientation?: 'vertical' | 'horizontal'
  onDrag: (delta: number) => void
  className?: string
}

/** A mouse-drag handle for resizing adjacent panes. */
export function ResizeHandle({ orientation = 'vertical', onDrag, className = '' }: ResizeHandleProps): JSX.Element {
  const dragging = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const onDragRef = useRef(onDrag)
  onDragRef.current = onDrag

  useEffect(() => {
    const move = (e: MouseEvent): void => {
      if (!dragging.current) return
      const dx = e.clientX - last.current.x
      const dy = e.clientY - last.current.y
      last.current = { x: e.clientX, y: e.clientY }
      onDragRef.current(orientation === 'vertical' ? dx : dy)
    }
    const up = (): void => {
      dragging.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    return () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
  }, [orientation])

  return (
    <div
      className={`shrink-0 select-none ${
        orientation === 'vertical' ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'
      } hover:bg-blue-500/50 active:bg-blue-500 ${className}`}
      onMouseDown={(e) => {
        dragging.current = true
        last.current = { x: e.clientX, y: e.clientY }
        document.body.style.cursor = orientation === 'vertical' ? 'col-resize' : 'row-resize'
        document.body.style.userSelect = 'none'
        e.preventDefault()
      }}
    />
  )
}
