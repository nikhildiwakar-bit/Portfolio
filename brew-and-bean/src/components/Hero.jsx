import { lazy, Suspense, useEffect } from 'react'
import { motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { ArrowRight, Clock } from 'lucide-react'
import CoffeeImage from './ui/CoffeeImage'
import CoffeeArt from './ui/CoffeeArt'
import Button from './ui/Button'
import SplitText from './ui/SplitText'
import { images } from '../data/content'
import { useCanTilt } from '../hooks/useMedia'
import { useOpenStatus } from '../hooks/useOpenStatus'

const HeroScene = lazy(() => import('./three/HeroScene'))

const fade = (delay) => ({
  initial: { opacity: 0, y: 24 },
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
  const bg = useMotionTemplate`radial-gradient(560px circle at ${sx}% ${sy}%, rgba(184,121,69,0.24), transparent 60%)`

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
  const textY = useTransform(scrollY, [0, 600], [0, -40])
  const stageY = useTransform(scrollY, [0, 800], [0, 50])
  const { open, today } = useOpenStatus()
  const art = <CoffeeArt variant="hero" className="h-full w-full opacity-70" />

  return (
    <section id="home" className="grain relative isolate overflow-hidden bg-ink text-cream lg:min-h-[100svh]">
      <motion.div style={{ y: imgY }} className="absolute inset-x-0 -top-10 -z-30 h-[115%]">
        <CoffeeImage src={images.interior} art="hero" alt="" eager scrollZoom className="h-full w-full" />
      </motion.div>
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-ink via-ink/85 to-ink/40" />
      <div className="absolute inset-0 -z-20 bg-gradient-to-t from-ink via-transparent to-ink/70" />
      <MouseGlow />

      <div className="container-x relative grid items-center gap-4 pb-14 pt-28 lg:min-h-[100svh] lg:grid-cols-12 lg:gap-6 lg:pb-24 lg:pt-32">
        <motion.div style={{ y: textY }} className="lg:col-span-6">
          <motion.p {...fade(0.1)} className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-400">
            Specialty coffee · Indiranagar, Bengaluru
          </motion.p>
          <SplitText
            text="A Better Day Begins With *Better* Coffee."
            delay={0.25}
            className="mt-6 font-serif text-5xl font-medium leading-[1.05] sm:text-6xl xl:text-[5.2rem]"
          />
          <motion.p {...fade(0.9)} className="mt-7 max-w-md text-lg leading-relaxed text-cream/75">
            We roast our own beans and serve them at a long wooden counter. Come in for a cup, or take a bag home.
          </motion.p>
          <motion.div {...fade(1.05)} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button href="#menu">
              Explore Our Menu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button variant="outline" href="#story">Our Story</Button>
          </motion.div>
        </motion.div>

        {/* 3D stage: fixed height so nothing shifts while WebGL loads */}
        <motion.div style={{ y: stageY }} className="relative h-[380px] sm:h-[460px] lg:col-span-6 lg:h-[660px]">
          <Suspense fallback={art}>
            <HeroScene fallback={art} />
          </Suspense>
        </motion.div>
      </div>

      <motion.div {...fade(1.4)} className="absolute inset-x-0 bottom-0 hidden border-t border-cream/10 bg-ink/50 backdrop-blur-sm lg:block">
        <div className="container-x flex items-center justify-between py-4 text-sm text-cream/70">
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-caramel" />
            <span className={open ? 'text-cream' : ''}>{open ? 'Open now' : 'Closed right now'}</span>
            <span className="text-cream/40">·</span>
            Today {today.time}
          </p>
          <p>14, 12th Main Road, Indiranagar</p>
        </div>
      </motion.div>
    </section>
  )
}
