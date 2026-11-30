import { useEffect } from 'react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion'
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

const TILES = [
  { label: 'Hot coffee', sub: 'Espresso, latte, mocha', icon: Coffee, filter: 'hot' },
  { label: 'Iced coffee', sub: 'Cold brew and more', icon: Snowflake, filter: 'iced' },
  { label: 'Signature', sub: 'Our small-lot pour', icon: Sparkles, filter: 'signature' },
  { label: 'Full menu', sub: 'Everything we serve', icon: BookOpen, href: '#menu' },
]

export default function Hero() {
  const canMove = useCanTilt()
  const { scrollY } = useScroll()
  const bgY = useTransform(scrollY, [0, 800], [0, 140])
  const textY = useTransform(scrollY, [0, 600], [0, -40])
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 50, damping: 20 })
  const sy = useSpring(my, { stiffness: 50, damping: 20 })
  const px = useTransform(sx, [-0.5, 0.5], [18, -18])
  const py = useTransform(sy, [-0.5, 0.5], [12, -12])
  const { open, today } = useOpenStatus()

  // The photo drifts slightly against the cursor for a sense of depth
  useEffect(() => {
    if (!canMove) return undefined
    const on = (e) => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5) }
    window.addEventListener('pointermove', on, { passive: true })
    return () => window.removeEventListener('pointermove', on)
  }, [canMove, mx, my])

  const pick = (t) => (e) => {
    if (!t.filter) return
    e.preventDefault()
    window.dispatchEvent(new CustomEvent('bb:filter', { detail: t.filter }))
    document.getElementById('coffee')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="home" className="relative isolate overflow-hidden bg-ink text-cream">
      <motion.div style={{ y: bgY }} className="absolute inset-x-0 -top-10 -z-30 h-[118%]">
        <motion.div style={{ x: px, y: py }} className="h-full w-full scale-110">
          <CoffeeImage src={images.beans} art="beans" alt="" eager className="h-full w-full" />
        </motion.div>
      </motion.div>
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-ink via-ink/80 to-ink/10" />
      <div className="absolute inset-0 -z-20 bg-gradient-to-t from-ink via-transparent to-ink/60" />

      <div className="container-x relative flex items-center pb-10 pt-32 lg:min-h-[88svh]">
        <motion.div style={{ y: textY }} className="max-w-2xl">
          <motion.p {...fade(0.1)} className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-400">
            Specialty coffee · Indiranagar, Bengaluru
          </motion.p>
          <SplitText
            text="A Better Day Begins With *Better* Coffee."
            delay={0.25}
            className="mt-6 font-serif text-5xl font-medium leading-[1.05] sm:text-6xl xl:text-[5.4rem]"
          />
          <motion.p {...fade(0.9)} className="mt-7 max-w-md text-lg leading-relaxed text-cream/80">
            We roast our own beans and serve them at a long wooden counter. Come in for a cup, or take a bag home.
          </motion.p>
          <motion.div {...fade(1.05)} className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button href="#menu">
              Explore Our Menu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button variant="outline" href="#story">Our Story</Button>
          </motion.div>
          <motion.p {...fade(1.2)} className="mt-8 flex items-center gap-2 text-sm text-cream/65">
            <Clock className="h-4 w-4 text-caramel" />
            <span className={open ? 'text-cream' : ''}>{open ? 'Open now' : 'Closed right now'}</span>
            <span className="text-cream/30">·</span>
            Today {today.time}
          </motion.p>
        </motion.div>
      </div>

      {/* Quick picks, like the counter's category signs */}
      <div className="container-x relative pb-12 lg:pb-16">
        <motion.ul {...fade(1.35)} className="grid gap-px overflow-hidden rounded-md border border-cream/10 bg-cream/10 sm:grid-cols-2 lg:grid-cols-4">
          {TILES.map((t) => (
            <li key={t.label} className="bg-ink/85 backdrop-blur-sm">
              <a href={t.href || '#coffee'} onClick={pick(t)} className="group flex items-center gap-4 p-5 transition-colors hover:bg-espresso-800">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-sm bg-caramel/15 text-caramel transition-colors group-hover:bg-caramel group-hover:text-ink">
                  <t.icon className="h-5 w-5" strokeWidth={1.6} />
                </span>
                <span>
                  <span className="block font-serif text-lg">{t.label}</span>
                  <span className="block text-xs text-cream/55">{t.sub}</span>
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
