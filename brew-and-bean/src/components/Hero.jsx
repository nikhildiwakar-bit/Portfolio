import { useEffect } from 'react'
import { motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
import { ArrowRight, BookOpen, Clock, Coffee, Snowflake, Sparkles } from 'lucide-react'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'
import SplitText from './ui/SplitText'
import { images } from '../data/content'
import { useCanTilt } from '../hooks/useMedia'
import { useOpenStatus } from '../hooks/useOpenStatus'

const fade = (delay) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] },
})

// Soft edges on all four sides so the photo's dark backdrop melts into the page
const EDGE = 'linear-gradient(to right, transparent, #000 16%, #000 84%, transparent), linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)'
const FEATHER = { maskImage: EDGE, WebkitMaskImage: EDGE, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }

const TILES = [
  { label: 'Hot coffee', sub: 'Espresso, latte, mocha', icon: Coffee, filter: 'hot' },
  { label: 'Iced coffee', sub: 'Cold brew and more', icon: Snowflake, filter: 'iced' },
  { label: 'Signature', sub: 'Our small-lot pour', icon: Sparkles, filter: 'signature' },
  { label: 'Full menu', sub: 'Everything we serve', icon: BookOpen, href: '#menu' },
]

/** Warm light that follows the cursor, plus a pointer offset used to float the hero photo. */
function useMouse() {
  const canMove = useCanTilt()
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  useEffect(() => {
    if (!canMove) return undefined
    const on = (e) => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5) }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [canMove, mx, my])
  return { mx, my }
}

export default function Hero() {
  const { scrollY } = useScroll()
  const bgY = useTransform(scrollY, [0, 800], [0, 120])
  const textY = useTransform(scrollY, [0, 600], [0, -40])
  const { mx, my } = useMouse()
  const sx = useSpring(mx, { stiffness: 70, damping: 18 })
  const sy = useSpring(my, { stiffness: 70, damping: 18 })
  const px = useTransform(sx, [-0.5, 0.5], [-22, 22])
  const py = useTransform(sy, [-0.5, 0.5], [-16, 16])
  const rot = useTransform(sx, [-0.5, 0.5], [-3, 3])
  const glow = useMotionTemplate`radial-gradient(560px circle at ${useTransform(sx, [-0.5, 0.5], [30, 90])}% ${useTransform(sy, [-0.5, 0.5], [20, 80])}%, rgba(184,121,69,0.26), transparent 60%)`
  const { open, today } = useOpenStatus()

  const pick = (t) => (e) => {
    if (!t.filter) return
    e.preventDefault()
    window.dispatchEvent(new CustomEvent('bb:filter', { detail: t.filter }))
    document.getElementById('coffee')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="home" className="grain relative isolate overflow-hidden bg-ink text-cream">
      <motion.div style={{ y: bgY }} className="absolute inset-x-0 -top-10 -z-30 h-[115%]">
        <CoffeeImage src={images.interior} art="hero" alt="" eager scrollZoom className="h-full w-full opacity-60" />
      </motion.div>
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-ink via-ink/90 to-ink/60" />
      <div className="absolute inset-0 -z-20 bg-gradient-to-t from-ink via-transparent to-ink/80" />
      <motion.div aria-hidden="true" style={{ background: glow }} className="absolute inset-0 -z-10" />

      <div className="container-x relative grid items-center gap-6 pb-10 pt-28 lg:min-h-[88svh] lg:grid-cols-12 lg:pt-32">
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
          <motion.p {...fade(1.2)} className="mt-8 flex items-center gap-2 text-sm text-cream/60">
            <Clock className="h-4 w-4 text-caramel" />
            <span className={open ? 'text-cream' : ''}>{open ? 'Open now' : 'Closed right now'}</span>
            <span className="text-cream/30">·</span>
            Today {today.time}
          </motion.p>
        </motion.div>

        {/* Photo: its dark backdrop is feathered into the page with a soft mask, so the splash floats */}
        <motion.div {...fade(0.5)} className="relative mx-auto w-full max-w-[520px] lg:col-span-6 lg:max-w-none">
          <motion.div style={{ x: px, y: py, rotate: rot }} className="relative mx-auto aspect-square w-full max-w-[560px]">
            <motion.div animate={{ y: [0, -12, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }} className="h-full w-full">
              <img
                src={images.splash}
                alt="A cup of black coffee with a crown of coffee splashing out and beans flying through the air"
                width="990"
                height="990"
                fetchpriority="high"
                style={FEATHER}
                className="h-full w-full object-cover"
              />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* Quick picks, like the counter's category signs */}
      <div className="container-x relative pb-12 lg:pb-16">
        <motion.ul {...fade(1.35)} className="grid gap-px overflow-hidden rounded-md border border-cream/10 bg-cream/10 sm:grid-cols-2 lg:grid-cols-4">
          {TILES.map((t) => (
            <li key={t.label} className="bg-ink/80 backdrop-blur-sm">
              <a href={t.href || '#coffee'} onClick={pick(t)} className="group flex items-center gap-4 p-5 transition-colors hover:bg-espresso-800">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-sm bg-caramel/15 text-caramel transition-colors group-hover:bg-caramel group-hover:text-ink">
                  <t.icon className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span>
                  <span className="block font-serif text-lg">{t.label}</span>
                  <span className="block text-xs text-cream/50">{t.sub}</span>
                </span>
                <ArrowRight className="ml-auto h-4 w-4 text-cream/30 transition-all group-hover:translate-x-1 group-hover:text-caramel" />
              </a>
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  )
}
