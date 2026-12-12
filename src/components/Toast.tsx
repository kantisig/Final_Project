import { useEffect } from 'react'
import { useAppStore } from '../store/useAppStore'

export function Toast(): JSX.Element | null {
  const notice = useAppStore((s) => s.notice)
  const clearNotice = useAppStore((s) => s.clearNotice)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(clearNotice, 3200)
    return () => clearTimeout(timer)
  }, [notice, clearNotice])

  if (!notice) return null
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
      <div className="rounded-lg bg-gray-900 px-4 py-2 text-sm text-white shadow-lg ring-1 ring-black/10 dark:bg-gray-100 dark:text-gray-900">
        {notice}
      </div>
    </div>
  )
}
