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
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { lockScroll(open); return () => lockScroll(false) }, [open])

  const go = (id: string) => { setOpen(false); setTimeout(() => scrollToId(id), open ? 250 : 0) }

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? 'border-b border-ink/10 bg-coconut/90 backdrop-blur-xl' : 'border-b border-transparent bg-transparent'}`}>
      <nav className="container-x flex h-[72px] items-center justify-between" aria-label="Main">
        <a href="#home" onClick={(e) => { e.preventDefault(); go('home') }} className="leading-none" aria-label={`${BRAND.name} – home`}>
          <span className="block font-display text-[1.45rem] font-bold tracking-tight text-forest">Shakers <i className="font-medium text-melon">’n’</i> Juicers</span>
          <span className="mt-1 hidden text-[10px] font-bold uppercase tracking-[.24em] text-ink/50 sm:block">Juice &amp; Shakes · Vesu, Surat</span>
        </a>

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <li key={n.id}>
              <a href={`#${n.id}`} onClick={(e) => { e.preventDefault(); go(n.id) }} aria-current={active === n.id ? 'page' : undefined}
                className={`relative rounded-full px-4 py-2 text-sm font-medium transition-colors ${active === n.id ? 'text-melon' : 'text-ink/70 hover:text-ink'}`}>
                {n.label}
                {active === n.id && <motion.span layoutId="navdot" className="absolute inset-x-4 -bottom-0.5 h-[2px] rounded bg-melon" />}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <button onClick={() => openOrder(true)} className="relative grid h-11 w-11 place-items-center rounded-full border border-ink/15 text-ink hover:border-melon hover:text-melon" aria-label={`Open order list, ${count} items`}>
            <ShoppingBag size={18} />
            {count > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-melon px-1 text-[11px] font-bold text-white">{count}</span>}
          </button>
          <span className="hidden sm:block"><button onClick={() => go('menu')} className="btn btn-dark !py-3">Explore Menu</button></span>
          <button onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-full border border-ink/15 lg:hidden" aria-label="Open menu" aria-expanded={open}><Menu size={20} /></button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] flex flex-col bg-coconut px-6 pb-8 pt-5 lg:hidden" initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.35 }} role="dialog" aria-modal="true" aria-label="Menu">
            <div className="flex items-center justify-between">
              <span className="font-display text-xl font-bold text-forest">{BRAND.name}</span>
              <button onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center rounded-full border border-ink/15" aria-label="Close menu"><X size={20} /></button>
            </div>
            <ul className="mt-10 flex flex-1 flex-col">
              {NAV.map((n, i) => (
                <motion.li key={n.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                  <a href={`#${n.id}`} onClick={(e) => { e.preventDefault(); go(n.id) }} className={`block border-b border-ink/10 py-4 font-display text-3xl font-semibold ${active === n.id ? 'text-melon' : 'text-forest'}`}>{n.label}</a>
                </motion.li>
              ))}
            </ul>
            <div className="flex gap-3">
              <button onClick={() => go('menu')} className="btn btn-primary flex-1">Explore Menu</button>
              <a href={LINKS.tel} className="btn btn-outline flex-1"><Phone size={16} /> Call</a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
