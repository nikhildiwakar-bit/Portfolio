import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Armchair, Coffee, Flame, Leaf } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import TiltCard from './ui/TiltCard'
import CoffeeImage from './ui/CoffeeImage'
import { BeanMark } from './ui/Logo'
import { experience, images } from '../data/content'
import { usePrefersReducedMotion } from '../hooks/useMedia'

const icons = { Flame, Coffee, Leaf, Armchair }

// Floating beans drift at different speeds as you scroll — layered depth in plain DOM.
const FLOATERS = [
  { left: '6%', top: '14%', size: 'h-10 w-10', speed: -120, rot: 40 },
  { left: '90%', top: '22%', size: 'h-14 w-14', speed: -220, rot: -60 },
  { left: '14%', top: '78%', size: 'h-16 w-16', speed: -300, rot: 80 },
  { left: '84%', top: '74%', size: 'h-8 w-8', speed: -90, rot: -30 },
]

function Floater({ f, progress, reduced }) {
  const y = useTransform(progress, [0, 1], [-f.speed / 2, f.speed / 2])
  const rotate = useTransform(progress, [0, 1], [-f.rot, f.rot])
  return (
    <motion.div
      aria-hidden="true"
      style={{ left: f.left, top: f.top, ...(reduced ? {} : { y, rotate }) }}
      className={`pointer-events-none absolute text-caramel/70 drop-shadow-2xl ${f.size}`}
    >
      <BeanMark className="h-full w-full" />
    </motion.div>
  )
}

export default function Experience() {
  const ref = useRef(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const bgY = useTransform(scrollYProgress, [0, 1], ['-8%', '8%'])

  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-ink py-28 text-cream sm:py-36" aria-label="The premium coffee experience">
      <motion.div style={reduced ? undefined : { y: bgY }} className="absolute inset-x-0 -top-[10%] -z-20 h-[120%]">
        <CoffeeImage src={images.visit} art="beans" alt="" scrollZoom className="h-full w-full" />
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink via-ink/75 to-ink" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(22,13,9,0.9))]" />
      {FLOATERS.map((f, i) => <Floater key={i} f={f} progress={scrollYProgress} reduced={reduced} />)}

      <div className="container-x relative">
        <SectionHeading light eyebrow="The Premium Coffee Experience" title="Step Inside, Slow Down" text="Every detail, from the roast to the room, is designed to make the moment count." />

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {experience.map((e, i) => {
            const Icon = icons[e.icon]
            return (
              <Reveal key={e.title} delay={i * 0.1} className="[perspective:1000px]">
                <TiltCard className="group h-full rounded-3xl">
                  <div className="h-full rounded-3xl border border-cream/15 bg-ink/50 p-8 shadow-2xl shadow-black/40 backdrop-blur-md transition-colors duration-500 [transform-style:preserve-3d] hover:border-caramel/60 hover:bg-espresso-800/70">
                    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-caramel/15 text-caramel transition-all duration-500 [transform:translateZ(30px)] group-hover:bg-caramel group-hover:text-ink">
                      <Icon className="h-6 w-6" strokeWidth={1.5} />
                    </div>
                    <h3 className="mt-7 font-serif text-2xl [transform:translateZ(20px)]">{e.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-cream/65">{e.text}</p>
                  </div>
                </TiltCard>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
