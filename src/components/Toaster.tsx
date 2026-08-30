import { useEffect, useState } from 'react'
import { Check, TriangleAlert } from 'lucide-react'

type Toast = { id: number; message: string; tone: 'good' | 'bad' }

let push: ((message: string, tone?: 'good' | 'bad') => void) | null = null
let nextId = 1

export function toast(message: string, tone: 'good' | 'bad' = 'good') {
  push?.(message, tone)
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    push = (message, tone = 'good') => {
      const id = nextId++
      setToasts((t) => [...t, { id, message, tone }])
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
    }
    return () => {
      push = null
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="fade-up flex max-w-md items-center gap-2.5 rounded-[4px] border border-line bg-surface px-4 py-2.5 text-[13.5px] text-ink shadow-[0_18px_40px_-24px_rgba(23,32,28,0.35)]"
        >
          {t.tone === 'good' ? (
            <Check size={16} className="shrink-0 text-good" />
          ) : (
            <TriangleAlert size={16} className="shrink-0 text-bad" />
          )}
          {t.message}
        </div>
      ))}
    </div>
  )
}
