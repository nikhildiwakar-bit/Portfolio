import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface OrderLine { id: string; name: string; qty: number }
interface Ctx {
  lines: OrderLine[]
  count: number
  open: boolean
  setOpen: (o: boolean) => void
  add: (id: string, name: string) => void
  change: (id: string, d: number) => void
  clear: () => void
  toast: string | null
}
const OrderCtx = createContext<Ctx | null>(null)
const KEY = 'snj-order-v1'

export function OrderProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<OrderLine[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
  })
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)) } catch { /* ignore */ } }, [lines])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t) }, [toast])

  const add = useCallback((id: string, name: string) => {
    setLines((l) => (l.some((x) => x.id === id) ? l.map((x) => (x.id === id ? { ...x, qty: x.qty + 1 } : x)) : [...l, { id, name, qty: 1 }]))
    setToast(`${name} added to your order list`)
  }, [])
  const change = useCallback((id: string, d: number) => {
    setLines((l) => l.map((x) => (x.id === id ? { ...x, qty: x.qty + d } : x)).filter((x) => x.qty > 0))
  }, [])
  const clear = useCallback(() => setLines([]), [])
  const count = useMemo(() => lines.reduce((s, l) => s + l.qty, 0), [lines])

  return <OrderCtx.Provider value={{ lines, count, open, setOpen, add, change, clear, toast }}>{children}</OrderCtx.Provider>
}

export function useOrder() {
  const c = useContext(OrderCtx)
  if (!c) throw new Error('OrderProvider missing')
  return c
}
