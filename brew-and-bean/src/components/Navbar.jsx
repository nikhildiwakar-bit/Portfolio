import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion'
import { Menu, ShoppingBag, X } from 'lucide-react'
import Logo from './ui/Logo'
import { SocialLinks } from './ui/Social'
import { navLinks } from '../data/content'
import { useCart } from '../context/CartContext'
import { useScrollSpy } from '../hooks/useScrollSpy'

const ids = navLinks.map((l) => l.href.slice(1))

export default function Navbar() {
  const { count, setOpen: openCart } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const active = useScrollSpy(ids)
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28 })

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    const esc = (e) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', esc)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', esc)
    }
  }, [menuOpen])

  const cartButton = (
    <button
      type="button"
      onClick={() => openCart(true)}
      aria-label={`Open cart, ${count} ${count === 1 ? 'item' : 'items'}`}
      className="relative flex h-11 w-11 items-center justify-center rounded-full border border-cream/25 text-cream transition hover:border-caramel hover:text-caramel"
    >
      <ShoppingBag className="h-5 w-5" />
      <AnimatePresence>
        {count > 0 && (
          <motion.span
            key={count}
            initial={{ scale: 0.4 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-caramel px-1 text-[11px] font-semibold text-ink"
          >
            {count}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${
          scrolled ? 'bg-ink/85 py-3 shadow-xl shadow-black/20 backdrop-blur-md' : 'bg-transparent py-5'
        }`}
      >
        <nav className="container-x flex items-center justify-between" aria-label="Main">
          <Logo />
          <ul className="hidden items-center gap-9 md:flex">
            {navLinks.map((l) => {
              const isActive = active === l.href.slice(1)
              return (
                <li key={l.href}>
                  <a
                    href={l.href}
                    aria-current={isActive ? 'true' : undefined}
                    className={`relative py-1 text-sm tracking-wide transition-colors ${isActive ? 'text-caramel' : 'text-cream/80 hover:text-cream'}`}
                  >
                    {l.label}
                    <span className={`absolute inset-x-0 -bottom-0.5 h-px origin-left bg-caramel transition-transform duration-300 ${isActive ? 'scale-x-100' : 'scale-x-0'}`} />
                  </a>
                </li>
              )
            })}
          </ul>
          <div className="flex items-center gap-3">
            {cartButton}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-cream/25 text-cream md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </nav>
        <motion.div aria-hidden="true" style={{ scaleX: progress }} className="absolute inset-x-0 bottom-0 h-px origin-left bg-caramel" />
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ clipPath: 'circle(0% at 92% 4%)' }}
            animate={{ clipPath: 'circle(150% at 92% 4%)' }}
            exit={{ clipPath: 'circle(0% at 92% 4%)' }}
            transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
            className="fixed inset-0 z-50 flex flex-col bg-espresso-900 px-6 py-5 md:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="flex items-center justify-between">
              <Logo />
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center rounded-full border border-cream/25 text-cream">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="mt-12 flex flex-1 flex-col gap-1">
              {navLinks.map((l, i) => (
                <motion.li key={l.href} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.07 }}>
                  <a
                    href={l.href}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-baseline gap-4 border-b border-cream/10 py-4 font-serif text-4xl ${active === l.href.slice(1) ? 'text-caramel' : 'text-cream'}`}
                  >
                    <span className="font-sans text-xs text-cream/40">0{i + 1}</span>
                    {l.label}
                  </a>
                </motion.li>
              ))}
            </ul>
            <div className="pb-4 text-cream">
              <p className="mb-4 text-xs uppercase tracking-[0.25em] text-cream/50">Follow us</p>
              <SocialLinks />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
