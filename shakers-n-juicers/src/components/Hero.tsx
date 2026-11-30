import { motion } from 'framer-motion'
import { MapPin, Star } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { BRAND } from '../data/content'
import { prefersReducedMotion } from '../lib/utils'
import { scrollToId } from '../lib/scroll'
import { Photo } from './Photo'

gsap.registerPlugin(ScrollTrigger)

const up = (d: number) => ({ initial: { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: d, ease: [0.22, 1, 0.36, 1] as const } })

export default function Hero() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-speed]').forEach((el) => {
        gsap.to(el, { y: -parseFloat(el.dataset.speed || '0') * 90, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      })
    }, root)
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5
      gsap.to('[data-mouse]', { x: (_i: number, t: HTMLElement) => x * parseFloat(t.dataset.mouse || '0') * 24, y: (_i: number, t: HTMLElement) => y * parseFloat(t.dataset.mouse || '0') * 24, duration: 1, ease: 'power3.out', overwrite: 'auto' })
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => { ctx.revert(); window.removeEventListener('pointermove', move) }
  }, [])

  const card = (name: string, alt: string, rot: number, d: number, speed: number, mouse: number, cls = '') => (
    <motion.div className={cls} initial={{ opacity: 0, y: 50, rotate: rot * 2 }} animate={{ opacity: 1, y: 0, rotate: rot }} transition={{ duration: 1.1, delay: d, ease: [0.22, 1, 0.36, 1] }}>
      <div data-speed={speed}><div data-mouse={mouse}><div className="print rounded-[6px]"><Photo name={name} alt={alt} eager sizes="(min-width:1024px) 22vw, 44vw" className="rounded-[3px]" /></div></div></div>
    </motion.div>
  )

  return (
    <section id="home" ref={root} className="relative overflow-hidden bg-coconut pb-16 pt-28 sm:pt-32 lg:pb-24" aria-labelledby="hero-title">
      <div className="pointer-events-none absolute -right-40 top-0 h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,#FFE2B8_0%,rgba(255,226,184,0)_68%)]" />
      <div className="pointer-events-none absolute -left-40 bottom-0 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,#FFD3D6_0%,rgba(255,211,214,0)_68%)]" />
      <div className="container-x relative grid items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-8">
        <div>
          <motion.p {...up(0.1)} className="inline-flex items-center gap-2 text-sm font-semibold text-ink/65"><MapPin size={16} className="text-melon" /> Times Corner, VIP Road · Vesu, Surat</motion.p>
          <h1 id="hero-title" className="mt-5 font-display text-[clamp(2.7rem,6.6vw,5.6rem)] font-semibold leading-[1.02] text-forest">
            <>
                <span className="block overflow-hidden pb-[.1em] -mb-[.1em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}>Freshness You</motion.span></span>
                <span className="block overflow-hidden pb-[.1em] -mb-[.1em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1, delay: 0.27, ease: [0.22, 1, 0.36, 1] }}>Can <i className="font-medium text-melon">Feel.</i></motion.span></span>
                <span className="block overflow-hidden pb-[.12em] -mb-[.12em]"><motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1, delay: 0.39, ease: [0.22, 1, 0.36, 1] }}>Flavours You’ll <i className="font-medium text-melon">Love.</i></motion.span></span>
            </>
          </h1>
          <motion.p {...up(0.6)} className="mt-6 max-w-lg text-lg leading-relaxed text-ink/70">
            Discover delicious shakes, refreshing juices, and irresistible flavours at Shakers 'n' Juicers.
          </motion.p>
          <motion.div {...up(0.72)} className="mt-8 flex flex-wrap gap-3">
            <button onClick={() => scrollToId('menu')} className="btn btn-primary">Explore Our Menu</button>
            <button onClick={() => scrollToId('location')} className="btn btn-outline">Visit Our Store</button>
          </motion.div>
          <motion.dl {...up(0.85)} className="mt-10 flex flex-wrap gap-x-9 gap-y-4 border-t border-ink/10 pt-6">
            <div><dt className="text-xs font-bold uppercase tracking-widest text-ink/45">Google rating</dt><dd className="mt-1 flex items-center gap-1.5 font-display text-2xl font-semibold text-forest"><Star size={18} className="fill-mango text-mango" /> {BRAND.rating}<span className="text-sm font-normal text-ink/55"> / 5 · {BRAND.ratingCount} reviews</span></dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-widest text-ink/45">Average spend</dt><dd className="mt-1 font-display text-2xl font-semibold text-forest">{BRAND.priceRange.replace(' per person', '')}<span className="text-sm font-normal text-ink/55"> / person</span></dd></div>
            <div><dt className="text-xs font-bold uppercase tracking-widest text-ink/45">Enjoy it</dt><dd className="mt-1 font-display text-2xl font-semibold text-forest">Dine-in · Takeaway · Delivery</dd></div>
          </motion.dl>
        </div>

        {/* real photos, shown whole, arranged like prints on a table */}
        <div className="relative mx-auto grid w-full max-w-[560px] grid-cols-2 items-start gap-4 sm:gap-6" aria-label="Photos from the shop">
          <div className="space-y-4 pt-0 sm:space-y-6">
            {card('watermelon-bowl', 'Watermelon served in a carved watermelon bowl', -3, 0.5, 0.35, 1, 'w-full')}
            {card('coconut-rajwadi', 'Coconut Rajwadi with dry fruits in a whole coconut', 2.5, 0.8, 0.6, -1.4, 'w-full')}
          </div>
          <div className="space-y-4 pt-10 sm:space-y-6 sm:pt-16">
            {card('shake-trio', 'Three fresh drinks on the counter', 3, 0.65, 0.5, -0.8, 'w-full')}
            {card('fruit-shake', 'Layered fruit shake in a glass mug', -2.5, 0.95, 0.3, 1.2, 'w-full')}
          </div>
        </div>
      </div>
    </section>
  )
}
