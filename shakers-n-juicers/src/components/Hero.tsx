import { motion } from 'framer-motion'
import { ChevronDown, MapPin, Star } from 'lucide-react'
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { BRAND, img, SERVICES } from '../data/content'
import { hasWebGL, prefersReducedMotion, useMediaQuery } from '../lib/utils'
import { scrollToId } from '../lib/scroll'
import { FruitArt } from './FruitArt'

gsap.registerPlugin(ScrollTrigger)
const JuiceGlass = lazy(() => import('../three/JuiceGlass'))

function GlassFallback() {
  return (
    <div className="grid h-full w-full place-items-center">
      <FruitArt kind="glass" size={300} className="float drop-shadow-[0_30px_60px_rgba(255,90,30,.5)]" />
    </div>
  )
}

export default function Hero({ ready }: { ready: boolean }) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [webgl] = useState(() => hasWebGL() && !prefersReducedMotion())
  const mobile = useMediaQuery('(max-width: 767px)')

  useEffect(() => {
    if (!root.current) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 })
    io.observe(root.current)
    return () => io.disconnect()
  }, [])

  // mouse-follow + scroll parallax for background blobs & chips
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((el) => {
        const d = parseFloat(el.dataset.depth || '0')
        gsap.to(el, { yPercent: -d * 40, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      })
    }, root)
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5, y = e.clientY / window.innerHeight - 0.5
      gsap.to('[data-mouse]', { x: (_i: number, t: HTMLElement) => -x * parseFloat(t.dataset.mouse || '0') * 60, y: (_i: number, t: HTMLElement) => -y * parseFloat(t.dataset.mouse || '0') * 60, duration: 1.2, ease: 'power3.out', overwrite: 'auto' })
    }
    if (!prefersReducedMotion()) window.addEventListener('pointermove', move, { passive: true })
    return () => { ctx.revert(); window.removeEventListener('pointermove', move) }
  }, [])

  const line = (children: React.ReactNode, i: number) => (
    <span className="block overflow-hidden pb-[.12em] -mb-[.12em]">
      <motion.span className="block" initial={{ y: '110%', rotate: 3 }} animate={ready ? { y: 0, rotate: 0 } : {}} transition={{ duration: 1.1, delay: 0.1 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}>{children}</motion.span>
    </span>
  )
  const fade = (i: number) => ({ initial: { opacity: 0, y: 24 }, animate: ready ? { opacity: 1, y: 0 } : {}, transition: { duration: 0.9, delay: 0.5 + i * 0.1, ease: [0.22, 1, 0.36, 1] as const } })

  return (
    <section id="home" ref={root} className="relative isolate flex min-h-[100svh] items-center overflow-hidden bg-forest-950 pt-24" aria-labelledby="hero-title">
      {/* ambient gradient + blobs */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_40%,#0F4A3A_0%,#072A21_55%,#041A14_100%)]" />
      <div data-depth="0.6" className="absolute inset-0 -z-10"><div data-mouse="0.8" className="absolute -left-24 top-10 h-[420px] w-[420px] rounded-full bg-orange/30 blur-[120px]" /></div>
      <div data-depth="0.3" className="absolute inset-0 -z-10"><div data-mouse="1.2" className="absolute right-[-6%] top-[18%] h-[460px] w-[460px] rounded-full bg-melon/25 blur-[130px]" /></div>
      <div data-depth="0.9" className="absolute inset-0 -z-10"><div data-mouse="0.5" className="absolute bottom-[-8%] left-[38%] h-[360px] w-[360px] rounded-full bg-lime/20 blur-[120px]" /></div>
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '28px 28px' }} />

      <div className="container-x grid w-full items-center gap-4 lg:grid-cols-[1.05fr_1fr]">
        <div className="relative z-10 pb-6 lg:pb-0">
          <motion.div {...fade(0)}>
            <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-coconut">
              <MapPin size={14} className="text-mango" /> Vesu, Surat · Dine-in · Takeaway · Home Delivery
            </span>
          </motion.div>
          <h1 id="hero-title" className="mt-6 font-display text-[clamp(2.6rem,7.2vw,6rem)] font-extrabold leading-[.98] tracking-tight text-coconut">
            {line(<>Freshness You</>, 0)}
            {line(<>Can <span className="text-3d">Feel.</span></>, 1)}
            {line(<span className="grad-text">Flavours You’ll Love.</span>, 2)}
          </h1>
          <motion.p {...fade(1)} className="mt-6 max-w-xl text-lg leading-relaxed text-coconut/75">
            Discover delicious shakes, refreshing juices, and irresistible flavours at Shakers 'n' Juicers.
          </motion.p>
          <motion.div {...fade(2)} className="mt-9 flex flex-wrap gap-3">
            <button onClick={() => scrollToId('menu')} className="btn btn-primary">Explore Our Menu</button>
            <button onClick={() => scrollToId('location')} className="btn btn-glass">Visit Our Store</button>
          </motion.div>
          <motion.div {...fade(3)} className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-coconut/70">
            <span className="flex items-center gap-1.5"><Star size={16} className="fill-mango text-mango" /> <b className="text-coconut">{BRAND.rating}</b> / 5 · {BRAND.ratingCount} Google reviews</span>
            <span className="hidden h-4 w-px bg-white/20 sm:block" />
            <span>{BRAND.priceRange}</span>
          </motion.div>
        </div>

        <div ref={stage} className="relative h-[460px] sm:h-[560px] lg:h-[min(80vh,720px)]" data-cursor="">
          <div className="absolute inset-x-0 top-1/2 mx-auto h-[70%] w-[70%] -translate-y-1/2 rounded-full bg-gradient-to-br from-orange/30 to-melon/20 blur-3xl" />
          {webgl ? (
            <Suspense fallback={<GlassFallback />}>
              <JuiceGlass quality={mobile ? 'low' : 'high'} active={visible && ready} />
            </Suspense>
          ) : <GlassFallback />}

          {/* glass chips floating around the 3D scene */}
          <div data-mouse="0.6" className="absolute left-0 top-8 hidden sm:block">
            <motion.div {...fade(4)} className="glass float flex items-center gap-3 rounded-2xl p-2.5 pr-4" style={{ ['--d' as string]: '7s' }}>
              <img src={img('watermelon.webp')} alt="" width={52} height={52} className="h-[52px] w-[52px] rounded-xl object-cover" />
              <div className="text-xs"><p className="font-bold text-coconut">Watermelon</p><p className="text-coconut/60">Popular pick</p></div>
            </motion.div>
          </div>
          <div data-mouse="1" className="absolute bottom-10 right-0 hidden sm:block">
            <motion.div {...fade(5)} className="glass float rounded-2xl p-2.5 pr-4" style={{ ['--d' as string]: '8s' }}>
              <div className="flex items-center gap-3">
                <img src={img('coconut-rajwadi.webp')} alt="" width={52} height={52} className="h-[52px] w-[52px] rounded-xl object-cover" />
                <div className="text-xs"><p className="font-bold text-coconut">Coconut Rajwadi</p><p className="text-coconut/60">with Dry Fruits</p></div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-5 hidden justify-center md:flex">
        <button onClick={() => scrollToId('menu')} className="flex flex-col items-center gap-1 text-[11px] uppercase tracking-[.25em] text-coconut/50 hover:text-mango" aria-label="Scroll to menu">
          Scroll <ChevronDown size={16} className="animate-bounce" />
        </button>
      </div>
      <span className="sr-only">{SERVICES.map((s) => s.title).join(', ')}</span>
    </section>
  )
}
