import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Banknote, CheckCircle2, CreditCard, Loader2, Smartphone, X } from 'lucide-react'
import { money, useCart } from '../context/CartContext'
import Button from './ui/Button'

const PAYMENTS = [
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'cod', label: 'Cash on delivery', icon: Banknote },
]

const validate = (f) => {
  const e = {}
  if (f.name.trim().length < 2) e.name = 'Please enter your name.'
  if (!/^[6-9]\d{9}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid 10-digit Indian mobile number.'
  if (f.address.trim().length < 10) e.address = 'Please enter your full delivery address.'
  return e
}

function Field({ label, error, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-widest text-espresso/60">{label}</span>
      {children}
      {error && <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </label>
  )
}

const input = (bad) => `w-full rounded-xl border bg-cream-50 px-4 py-3 text-sm outline-none transition focus:border-caramel ${bad ? 'border-red-500' : 'border-espresso/20'}`

export default function CheckoutModal() {
  const cart = useCart()
  const { checkoutOpen, setCheckoutOpen, items, subtotal, discount, delivery, total } = cart
  const [form, setForm] = useState({ name: '', phone: '', address: '', pay: 'upi' })
  const [errors, setErrors] = useState({})
  const [phase, setPhase] = useState('form') // form | processing | done
  const [order, setOrder] = useState(null)

  useEffect(() => {
    if (!checkoutOpen) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const esc = (e) => e.key === 'Escape' && phase !== 'processing' && close()
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', esc)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutOpen, phase])

  const close = () => {
    if (phase === 'done') cart.clear()
    setCheckoutOpen(false)
    setTimeout(() => { setPhase('form'); setOrder(null) }, 400)
  }

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }) }

  const submit = (e) => {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length) return
    setPhase('processing')
    setTimeout(() => {
      setOrder({ id: `BB-${Math.floor(10000 + Math.random() * 90000)}`, total, pay: PAYMENTS.find((p) => p.id === form.pay).label })
      setPhase('done')
      cart.notify('Order placed successfully (demo — no payment taken).')
    }, 1200)
  }

  return (
    <AnimatePresence>
      {checkoutOpen && (
        <div className="fixed inset-0 z-[66] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => phase !== 'processing' && close()} className="absolute inset-0 bg-ink/80 backdrop-blur-sm" />
          <motion.div
            initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            role="dialog" aria-modal="true" aria-label="Checkout"
            className="relative max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-cream text-espresso shadow-2xl sm:rounded-3xl"
          >
            <button type="button" onClick={close} disabled={phase === 'processing'} aria-label="Close checkout" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full hover:bg-espresso/10 disabled:opacity-40">
              <X className="h-5 w-5" />
            </button>

            {phase === 'done' ? (
              <div className="flex flex-col items-center px-8 py-14 text-center">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}>
                  <CheckCircle2 className="h-16 w-16 text-olive" strokeWidth={1.4} />
                </motion.div>
                <h2 className="mt-5 font-serif text-3xl">Thank you, {form.name.trim().split(' ')[0]}!</h2>
                <p className="mt-2 text-espresso/70">Order <strong>{order.id}</strong> is being prepared. Estimated delivery: 30–40 minutes.</p>
                <p className="mt-6 font-serif text-4xl text-caramel-600">{money(order.total)}</p>
                <p className="mt-1 text-sm text-espresso/55">Paid via {order.pay} · Demo order — no payment was taken</p>
                <Button variant="dark" className="mt-8" onClick={close}>Back to the café</Button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="grid md:grid-cols-5">
                <div className="space-y-4 p-7 sm:p-9 md:col-span-3">
                  <h2 className="font-serif text-3xl">Checkout</h2>
                  <Field label="Full name" error={errors.name}><input value={form.name} onChange={set('name')} autoComplete="name" className={input(errors.name)} placeholder="Aarav Sharma" /></Field>
                  <Field label="Mobile number" error={errors.phone}><input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" className={input(errors.phone)} placeholder="98765 43210" /></Field>
                  <Field label="Delivery address" error={errors.address}><textarea value={form.address} onChange={set('address')} rows={3} autoComplete="street-address" className={input(errors.address)} placeholder="Flat, street, area, city, PIN" /></Field>
                  <fieldset>
                    <legend className="mb-2 text-xs font-medium uppercase tracking-widest text-espresso/60">Payment</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {PAYMENTS.map(({ id, label, icon: Icon }) => (
                        <label key={id} className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-xs transition ${form.pay === id ? 'border-caramel bg-caramel/10' : 'border-espresso/15 hover:border-espresso/40'}`}>
                          <input type="radio" name="pay" value={id} checked={form.pay === id} onChange={set('pay')} className="sr-only" />
                          <Icon className="h-5 w-5" />{label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </div>
                <aside className="flex flex-col bg-espresso p-7 text-cream sm:p-9 md:col-span-2 md:rounded-br-3xl">
                  <h3 className="font-serif text-xl">Order summary</h3>
                  <ul className="mt-4 flex-1 space-y-2 text-sm">
                    {items.map((i) => <li key={i.id} className="flex justify-between gap-3"><span className="text-cream/80">{i.qty} × {i.name}</span><span className="tabular-nums">{money(i.price * i.qty)}</span></li>)}
                  </ul>
                  <dl className="mt-5 space-y-1.5 border-t border-cream/15 pt-4 text-sm">
                    <div className="flex justify-between text-cream/70"><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
                    {discount > 0 && <div className="flex justify-between text-caramel-400"><dt>Discount</dt><dd>−{money(discount)}</dd></div>}
                    <div className="flex justify-between text-cream/70"><dt>Delivery</dt><dd>{delivery ? money(delivery) : 'Free'}</dd></div>
                    <div className="flex justify-between pt-2 font-serif text-2xl"><dt>Total</dt><dd className="tabular-nums">{money(total)}</dd></div>
                  </dl>
                  <Button type="submit" disabled={phase === 'processing' || !items.length} className="mt-6 w-full">
                    {phase === 'processing' ? <><Loader2 className="h-4 w-4 animate-spin" /> Placing order…</> : `Place order · ${money(total)}`}
                  </Button>
                  <p className="mt-3 text-center text-[11px] text-cream/45">Demo checkout — no real payment is taken.</p>
                </aside>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
