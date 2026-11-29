import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'framer-motion'
import { Coffee, Cog, Flame, Search } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import TiltCard from './ui/TiltCard'
import { steps } from '../data/story'

const icons = { Search, Flame, Cog, Coffee }

export default function Process() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 75%', 'end 65%'] })
  const line = useSpring(scrollYProgress, { stiffness: 80, damping: 24 })

  return (
    <section ref={ref} className="bg-cream py-24 sm:py-32" aria-label="Our coffee making process">
      <div className="container-x">
        <SectionHeading eyebrow="Our Coffee Making Process" title="Four Steps, No Shortcuts" text="Every cup passes through the same careful hands — from the first taste of the green bean to the final pour." />

        <div className="relative">
          {/* connecting line that draws as you scroll */}
          <div aria-hidden="true" className="absolute left-7 top-0 h-full w-px bg-espresso/10 lg:left-0 lg:top-7 lg:h-px lg:w-full">
            <motion.div style={{ scaleY: line }} className="h-full w-full origin-top bg-caramel lg:hidden" />
            <motion.div style={{ scaleX: line }} className="hidden h-full w-full origin-left bg-caramel lg:block" />
          </div>

          <ol className="grid gap-10 lg:grid-cols-4 lg:gap-6">
            {steps.map((s, i) => {
              const Icon = icons[s.icon]
              return (
                <Reveal as="li" key={s.title} delay={i * 0.12} className="relative pl-20 lg:pl-0 lg:pt-20">
                  <div className="absolute left-0 top-0 grid h-14 w-14 place-items-center rounded-full border border-caramel/40 bg-cream text-caramel-600 shadow-lg shadow-espresso/10">
                    <Icon className="h-6 w-6" strokeWidth={1.5} />
                  </div>
                  <TiltCard className="group rounded-3xl" max={6}>
                    <div className="rounded-3xl border border-espresso/10 bg-cream-50 p-7 shadow-sm transition-shadow duration-500 hover:shadow-2xl hover:shadow-espresso/15">
                      <p className="font-serif text-5xl text-espresso/10 transition-colors group-hover:text-caramel/40">0{i + 1}</p>
                      <h3 className="mt-2 font-serif text-2xl">{s.title}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-espresso/70">{s.text}</p>
                      <p className="mt-5 inline-block rounded-full bg-espresso px-3 py-1 text-xs text-cream">{s.stat}</p>
                    </div>
                  </TiltCard>
                </Reveal>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
