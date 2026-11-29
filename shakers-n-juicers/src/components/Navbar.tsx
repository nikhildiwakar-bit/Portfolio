import { AnimatePresence, motion } from 'framer-motion'
import { Menu, Phone, ShoppingBag, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BRAND, LINKS, NAV } from '../data/content'
import { useOrder } from '../hooks/useOrder'
import { useScrollSpy } from '../hooks/useScrollSpy'
import { lockScroll, scrollToId } from '../lib/scroll'

const ids = NAV.map((n) => n.id)

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useScrollSpy(ids)
  const { count, setOpen: openOrder } = useOrder()

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { lockScroll(open); return () => lockScroll(false) }, [open])

  const go = (id: string) => { setOpen(false); setTimeout(() => scrollToId(id), open ? 250 : 0) }

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? 'bg-forest-950/85 shadow-[0_10px_40px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl' : 'bg-transparent'}`}>
      <nav className="container-x flex h-[68px] items-center justify-between" aria-label="Main">
        <a href="#home" onClick={(e) => { e.preventDefault(); go('home') }} className="flex items-center gap-2.5" aria-label={`${BRAND.name} – home`}>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-mango via-orange to-melon shadow-glow">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 5h12l-1.5 14a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z" /><path d="M13 2l1.5 3" /></svg>
          </span>
          <span className="font-display text-lg font-extrabold leading-none tracking-tight text-coconut">Shakers <span className="text-mango">'n'</span> Juicers</span>
        </a>

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`} onClick={(e) => { e.preventDefault(); go(n.id) }} aria-current={active === n.id ? 'page' : undefined}
                className={`relative rounded-full px-4 py-2 text-sm font-medium transition-colors ${active === n.id ? 'text-mango' : 'text-coconut/80 hover:text-white'}`}>
                {n.label}
                {active === n.id && <motion.span layoutId="navdot" className="absolute inset-x-4 -bottom-0.5 h-0.5 rounded bg-mango" />}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <button onClick={() => openOrder(true)} className="btn-glass relative grid h-11 w-11 place-items-center rounded-full" aria-label={`Open order list, ${count} items`}>
            <ShoppingBag size={18} />
            {count > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-melon px-1 text-[11px] font-bold text-white">{count}</span>}
          </button>
          <span className="hidden sm:block"><button onClick={() => go('menu')} className="btn btn-primary !py-3">Explore Menu</button></span>
          <button onClick={() => setOpen(true)} className="btn-glass grid h-11 w-11 place-items-center rounded-full lg:hidden" aria-label="Open menu" aria-expanded={open}><Menu size={20} /></button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] flex flex-col bg-forest-950 px-6 pb-8 pt-5 lg:hidden" initial={{ clipPath: 'circle(0% at 92% 4%)' }} animate={{ clipPath: 'circle(150% at 92% 4%)' }} exit={{ clipPath: 'circle(0% at 92% 4%)' }} transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }} role="dialog" aria-modal="true" aria-label="Menu">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-extrabold text-coconut">{BRAND.name}</span>
              <button onClick={() => setOpen(false)} className="btn-glass grid h-11 w-11 place-items-center rounded-full" aria-label="Close menu"><X size={20} /></button>
            </div>
            <ul className="mt-10 flex flex-1 flex-col gap-1">
              {NAV.map((n, i) => (
                <motion.li key={n.id} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.06 }}>
                  <a href={`#${n.id}`} onClick={(e) => { e.preventDefault(); go(n.id) }} className={`block border-b border-white/10 py-3.5 font-display text-3xl font-extrabold ${active === n.id ? 'text-mango' : 'text-coconut'}`}>{n.label}</a>
                </motion.li>
              ))}
            </ul>
            <div className="flex gap-3">
              <button onClick={() => go('menu')} className="btn btn-primary flex-1">Explore Menu</button>
              <a href={LINKS.tel} className="btn btn-glass flex-1"><Phone size={16} /> Call</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
