import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react'
import { money, useCart } from '../context/CartContext'
import { PROMO } from '../data/content'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'

export default function CartDrawer() {
  const cart = useCart()
  const { open, setOpen, items, count, subtotal, discount, delivery, total, promo, toFreeDelivery } = cart
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', esc)
    }
  }, [open, setOpen])

  const submitCode = (e) => {
    e.preventDefault()
    if (code.trim().toUpperCase() === PROMO.code) {
      cart.applyPromo()
      cart.notify(`${PROMO.code} applied — ${PROMO.percent}% off`)
      setCode('')
      setCodeError('')
    } else {
      setCodeError('That code isn’t valid. Try ' + PROMO.code + '.')
    }
  }

  const checkout = () => {
    setOpen(false)
    cart.setCheckoutOpen(true)
  }

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-ink/70 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Shopping cart"
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-espresso/10 px-6 py-5">
              <h2 className="font-serif text-2xl">Your Cart <span className="text-base text-espresso/50">({count})</span></h2>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close cart" className="flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-espresso/10">
                <X className="h-5 w-5" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
                <ShoppingBag className="h-12 w-12 text-caramel" strokeWidth={1.2} />
                <p className="font-serif text-2xl">Your cart is empty</p>
                <p className="text-espresso/60">A better day begins with better coffee. Pick a favourite to get started.</p>
                <Button variant="dark" href="#coffee" onClick={() => setOpen(false)}>Browse coffee</Button>
              </div>
            ) : (
              <>
                <div className="border-b border-espresso/10 bg-cream px-6 py-3 text-xs text-espresso/70">
                  {toFreeDelivery > 0 ? <>Add <strong>{money(toFreeDelivery)}</strong> more for free delivery</> : <>🎉 You’ve unlocked free delivery</>}
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-espresso/10">
                    <motion.div animate={{ width: `${Math.min(100, ((subtotal - discount) / 499) * 100)}%` }} className="h-full rounded-full bg-caramel" />
                  </div>
                </div>
                <ul className="flex-1 divide-y divide-espresso/10 overflow-y-auto px-6">
                  <AnimatePresence initial={false}>
                    {items.map((i) => (
                      <motion.li key={i.id} layout exit={{ opacity: 0, height: 0 }} className="flex gap-4 overflow-hidden py-5">
                        <CoffeeImage src={i.img} art={i.art} position={i.pos} alt="" className="h-20 w-20 shrink-0 rounded-md" />
                        <div className="flex flex-1 flex-col justify-between">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-serif text-lg leading-tight">{i.name}</p>
                            <button type="button" onClick={() => cart.removeItem(i.id)} aria-label={`Remove ${i.name}`} className="text-espresso/40 transition hover:text-red-700">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center rounded-full border border-espresso/20">
                              <button type="button" onClick={() => cart.changeQty(i.id, -1)} aria-label={`Decrease ${i.name}`} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-espresso/10"><Minus className="h-3.5 w-3.5" /></button>
                              <span className="w-6 text-center text-sm tabular-nums" aria-live="polite">{i.qty}</span>
                              <button type="button" onClick={() => cart.changeQty(i.id, 1)} aria-label={`Increase ${i.name}`} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-espresso/10"><Plus className="h-3.5 w-3.5" /></button>
                            </div>
                            <span className="font-medium tabular-nums">{money(i.price * i.qty)}</span>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <div className="space-y-4 border-t border-espresso/10 bg-cream px-6 py-5">
                  {promo ? (
                    <div className="flex items-center justify-between rounded-xl bg-olive/15 px-4 py-3 text-sm text-olive-600">
                      <span className="flex items-center gap-2 font-medium"><Check className="h-4 w-4" />{PROMO.code} · {PROMO.percent}% off</span>
                      <button type="button" onClick={cart.clearPromo} className="underline underline-offset-2">Remove</button>
                    </div>
                  ) : (
                    <form onSubmit={submitCode} noValidate>
                      <div className="flex gap-2">
                        <label className="relative flex-1">
                          <span className="sr-only">Promo code</span>
                          <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso/40" />
                          <input
                            value={code}
                            onChange={(e) => { setCode(e.target.value); setCodeError('') }}
                            placeholder="Promo code"
                            className="w-full rounded-full border border-espresso/20 bg-cream-50 py-3 pl-10 pr-4 text-sm outline-none focus:border-caramel"
                          />
                        </label>
                        <Button variant="outlineDark" type="submit" className="!px-5 !py-3">Apply</Button>
                      </div>
                      {codeError && <p className="mt-2 text-xs text-red-700" role="alert">{codeError}</p>}
                    </form>
                  )}
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-espresso/70"><dt>Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
                    {discount > 0 && <div className="flex justify-between text-olive-600"><dt>Discount</dt><dd className="tabular-nums">−{money(discount)}</dd></div>}
                    <div className="flex justify-between text-espresso/70"><dt>Delivery</dt><dd className="tabular-nums">{delivery ? money(delivery) : 'Free'}</dd></div>
                    <div className="flex justify-between pt-2 font-serif text-xl"><dt>Total</dt><dd className="tabular-nums">{money(total)}</dd></div>
                  </dl>
                  <Button variant="dark" className="w-full" onClick={checkout}>Checkout</Button>
                  <button type="button" onClick={cart.clear} className="w-full text-center text-xs text-espresso/50 underline underline-offset-2 hover:text-espresso">Clear cart</button>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
