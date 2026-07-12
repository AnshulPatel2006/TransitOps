// Minimal toast system. `useToast()` returns push(message, tone).
// Rendered as retro nameplates (2px border + offset shadow) bottom-right.
import { createContext, useCallback, useContext, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'

const ToastCtx = createContext(() => {})

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const push = useCallback((msg, tone = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id}
               className="fade-up flex items-start gap-2.5 rounded-md border-2 border-black bg-white px-4 py-3 shadow-[4px_4px_0px_#000]">
            {t.tone === 'success'
              ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success" />
              : <XCircle size={16} className="mt-0.5 shrink-0 text-danger" />}
            <span className="text-[13px] font-semibold leading-snug text-slate-900">{t.msg}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
