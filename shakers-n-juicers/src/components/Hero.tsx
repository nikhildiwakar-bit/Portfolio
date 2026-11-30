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

  return (
    <section id="home" ref={root} className="relative overflow-hidden bg-coconut pb-16 pt-28 sm:pt-32 lg:pb-24" aria-labelledby="hero-title">
      <div className="pointer-events-none absolute -right-40 top-0 h-[640px] w-[640px] rounded-full bg-[radial-gradient(circle,#FFE2B8_0%,rgba(255,226,184,0)_68%)]" />
      <div className="pointer-events-none absolute -left-40 bottom-0 h-[480px] w-[480px] rounded-full bg-[radial-gradient(circle,#FFD3D6_0%,rgba(255,211,214,0)_68%)]" />
      <div className="container-x relative grid items-center gap-12 lg:grid-cols-[1.02fr_1fr] lg:gap-8">
        <div>
          <motion.p {...up(0.1)} className="inline-flex items-center gap-2 text-sm font-semibold text-ink/65"><MapPin size={16} className="text-melon" /> Times Corner, VIP Road · Vesu, Surat</motion.p>
          <h1 id="hero-title" className="mt-5 font-display text-[clamp(2.6rem,5.8vw,5rem)] font-semibold leading-[1.08] text-forest">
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

        {/* person enjoying a juice + real shop photos */}
        <div className="relative mx-auto w-full max-w-[560px] pb-10 sm:pb-14" aria-label="A guest enjoying fresh juice">
          <motion.div initial={{ opacity: 0, y: 40, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 1.1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <div data-speed="0.25"><div data-mouse="0.8" className="bob">
              <div className="overflow-hidden rounded-[32px] shadow-[0_40px_80px_-30px_rgba(7,42,25,.65)]"><Photo name="juice-person" alt="A smiling guest holding a tall glass of fresh orange juice" eager sizes="(min-width:1024px) 40vw, 92vw" /></div>
            </div></div>
          </motion.div>
          <motion.div className="absolute -left-3 bottom-0 w-[34%] sm:-left-8" initial={{ opacity: 0, y: 40, rotate: -10 }} animate={{ opacity: 1, y: 0, rotate: -5 }} transition={{ duration: 1, delay: 0.8, ease: [0.22, 1, 0.36, 1] }}>
            <div data-speed="0.6"><div data-mouse="-1.4"><div className="print rounded-[6px]"><Photo name="watermelon-bowl" alt="Watermelon served in a carved watermelon bowl" eager className="rounded-[3px]" /></div></div></div>
          </motion.div>
          <motion.div className="absolute -right-2 top-[10%] w-[30%] sm:-right-8" initial={{ opacity: 0, y: 40, rotate: 10 }} animate={{ opacity: 1, y: 0, rotate: 5 }} transition={{ duration: 1, delay: 1, ease: [0.22, 1, 0.36, 1] }}>
            <div data-speed="0.45"><div data-mouse="1.2"><div className="print rounded-[6px]"><Photo name="coconut-rajwadi" alt="Coconut Rajwadi with dry fruits" eager className="rounded-[3px]" /></div></div></div>
          </motion.div>
          <motion.div className="absolute -bottom-0 right-0 rounded-2xl bg-paper px-4 py-3 shadow-[0_20px_40px_-18px_rgba(22,40,31,.5)]" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3 }}>
            <p className="flex items-center gap-1.5 text-sm font-bold text-forest"><Star size={15} className="fill-mango text-mango" /> {BRAND.rating} <span className="font-normal text-ink/60">· {BRAND.ratingCount} Google reviews</span></p>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
