import { lazy, Suspense, useEffect } from 'react'
import { motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { ArrowRight, ChevronDown, Star } from 'lucide-react'
import CoffeeImage from './ui/CoffeeImage'
import CoffeeArt from './ui/CoffeeArt'
import Button from './ui/Button'
import SplitText from './ui/SplitText'
import { images } from '../data/content'
import { useCanTilt } from '../hooks/useMedia'

const HeroScene = lazy(() => import('./three/HeroScene'))

const fade = (delay) => ({
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] },
})

/** Warm light that follows the cursor behind the 3D stage. */
function MouseGlow() {
  const canMove = useCanTilt()
  const mx = useMotionValue(70)
  const my = useMotionValue(45)
  const sx = useSpring(mx, { stiffness: 60, damping: 20 })
  const sy = useSpring(my, { stiffness: 60, damping: 20 })
  const bg = useMotionTemplate`radial-gradient(600px circle at ${sx}% ${sy}%, rgba(184,121,69,0.28), transparent 60%)`

  useEffect(() => {
    if (!canMove) return undefined
    const on = (e) => { mx.set((e.clientX / window.innerWidth) * 100); my.set((e.clientY / window.innerHeight) * 100) }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [canMove, mx, my])

  return <motion.div aria-hidden="true" style={{ background: bg }} className="absolute inset-0 -z-10" />
}

export default function Hero() {
  const { scrollY } = useScroll()
  const imgY = useTransform(scrollY, [0, 800], [0, 120])
  const textY = useTransform(scrollY, [0, 600], [0, -50])
  const stageY = useTransform(scrollY, [0, 800], [0, 60])

  return (
    <section id="home" className="grain relative isolate overflow-hidden bg-ink text-cream lg:min-h-[100svh]">
      <motion.div style={{ y: imgY }} className="absolute inset-x-0 -top-10 -z-30 h-[115%]">
        <CoffeeImage src={images.hero} art="hero" alt="" eager scrollZoom className="h-full w-full" />
      </motion.div>
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-ink via-ink/85 to-ink/30" />
      <div className="absolute inset-0 -z-20 bg-gradient-to-t from-ink via-transparent to-ink/70" />
      <MouseGlow />
      {/* light shaft */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 -z-10 h-[140%] w-[45%] rotate-[18deg] bg-gradient-to-b from-caramel-400/20 via-caramel/5 to-transparent blur-2xl" />

      <div className="container-x relative grid items-center gap-4 pb-16 pt-28 lg:min-h-[100svh] lg:grid-cols-12 lg:gap-6 lg:pb-12 lg:pt-32">
        <motion.div style={{ y: textY }} className="lg:col-span-6 xl:col-span-6">
          <motion.p {...fade(0.1)} className="eyebrow flex items-center gap-3 !text-caramel-400">
            <span className="h-px w-10 bg-caramel" /> Small-batch specialty coffee
          </motion.p>
          <SplitText
            text="A Better Day Begins With *Better* Coffee."
            delay={0.25}
            className="mt-6 font-serif text-5xl font-medium leading-[1.05] sm:text-6xl xl:text-[5.2rem]"
          />
          <motion.p {...fade(0.9)} className="mt-7 max-w-xl text-lg leading-relaxed text-cream/75">
            Ethically sourced beans, roasted fresh every morning and poured with care. Step into a quieter, warmer corner of your day.
          </motion.p>
          <motion.div {...fade(1.05)} className="mt-9 flex flex-col gap-4 sm:flex-row">
            <Button href="#menu">
              Explore Our Menu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button variant="outline" href="#story">Our Story</Button>
          </motion.div>
          <motion.dl {...fade(1.2)} className="mt-12 flex gap-8 border-t border-cream/15 pt-7 sm:gap-10">
            {[['12+', 'Origins'], ['48h', 'Roast to cup'], ['4.9', 'Guest rating']].map(([n, l]) => (
              <div key={l}>
                <dt className="font-serif text-3xl text-caramel">{n}</dt>
                <dd className="mt-1 text-xs uppercase tracking-[0.2em] text-cream/55">{l}</dd>
              </div>
            ))}
          </motion.dl>
        </motion.div>

        {/* 3D stage — fixed height so nothing shifts while WebGL loads */}
        <motion.div style={{ y: stageY }} className="relative h-[400px] sm:h-[480px] lg:col-span-6 lg:h-[680px]">
          <Suspense fallback={<CoffeeArt variant="hero" className="h-full w-full rounded-[2rem] opacity-70" />}>
            <HeroScene fallback={<CoffeeArt variant="hero" className="h-full w-full rounded-[2rem] opacity-70" />} />
          </Suspense>

          <motion.div {...fade(1.5)} className="pointer-events-none absolute left-0 top-4 hidden rounded-full border border-cream/20 bg-ink/60 px-4 py-1.5 text-xs backdrop-blur sm:block">
            Ethiopia · Single Origin
          </motion.div>
          <motion.div {...fade(1.6)} className="pointer-events-none absolute bottom-4 left-0 hidden w-64 rounded-2xl border border-cream/15 bg-ink/55 p-4 backdrop-blur-md sm:block">
            <div className="flex gap-0.5 text-caramel" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-3.5 w-3.5 fill-current" />)}
            </div>
            <p className="mt-2 font-serif leading-snug">“The best cup of coffee in the city. Period.”</p>
          </motion.div>
          <motion.div {...fade(1.7)} className="pointer-events-none absolute bottom-4 right-0 hidden rounded-2xl bg-cream px-5 py-3 text-espresso shadow-2xl sm:block">
            <p className="text-[10px] uppercase tracking-[0.2em] text-espresso/55">Today’s special</p>
            <p className="font-serif text-lg">Honey Lavender Latte</p>
          </motion.div>
        </motion.div>
      </div>

      <a href="#coffee" aria-label="Scroll to featured coffee" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 text-cream/60 transition hover:text-caramel lg:block">
        <ChevronDown className="h-6 w-6 animate-bounce" />
      </a>
    </section>
  )
}
