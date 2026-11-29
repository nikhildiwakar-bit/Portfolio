import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { PROMO } from '../data/content'

const CartContext = createContext(null)
const KEY = 'brew-and-bean-cart'

const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    if (s && Array.isArray(s.items)) return s
  } catch {
    /* storage unavailable */
  }
  return { items: [], promo: false }
}

function reducer(state, a) {
  switch (a.type) {
    case 'add': {
      const found = state.items.find((i) => i.id === a.product.id)
      const { id, name, price, art, img } = a.product
      const items = found
        ? state.items.map((i) => (i.id === id ? { ...i, qty: i.qty + 1 } : i))
        : [...state.items, { id, name, price, art, img, qty: 1 }]
      return { ...state, items }
    }
    case 'qty':
      return {
        ...state,
        items: state.items.map((i) => (i.id === a.id ? { ...i, qty: i.qty + a.delta } : i)).filter((i) => i.qty > 0),
      }
    case 'drop':
      return { ...state, items: state.items.filter((i) => i.id !== a.id) }
    case 'promo':
      return { ...state, promo: a.value }
    case 'clear':
      return { items: [], promo: false }
    default:
      return state
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const notify = useCallback((message, tone = 'success') => setToast({ message, tone, id: Date.now() }), [])

  const value = useMemo(() => {
    const count = state.items.reduce((n, i) => n + i.qty, 0)
    const subtotal = state.items.reduce((n, i) => n + i.qty * i.price, 0)
    const discount = state.promo ? +(subtotal * (PROMO.percent / 100)).toFixed(2) : 0
    return {
      items: state.items,
      promo: state.promo,
      count,
      subtotal,
      discount,
      total: subtotal - discount,
      open,
      setOpen,
      toast,
      notify,
      add: (product) => {
        dispatch({ type: 'add', product })
        notify(`${product.name} added to your cart`)
      },
      changeQty: (id, delta) => dispatch({ type: 'qty', id, delta }),
      removeItem: (id) => dispatch({ type: 'drop', id }),
      applyPromo: () => dispatch({ type: 'promo', value: true }),
      clearPromo: () => dispatch({ type: 'promo', value: false }),
      clear: () => dispatch({ type: 'clear' }),
    }
  }, [state, open, toast, notify])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}

export const money = (n) => `$${n.toFixed(2)}`
