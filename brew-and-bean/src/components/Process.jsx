import { useRef } from 'react'
import { motion, useScroll, useSpring } from 'framer-motion'
import { Coffee, Cog, Flame, Search } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import { steps } from '../data/story'

const icons = { Search, Flame, Cog, Coffee }

export default function Process() {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 70%'] })
  const line = useSpring(scrollYProgress, { stiffness: 80, damping: 24 })

  return (
    <section ref={ref} className="bg-cream py-24 sm:py-32" aria-label="How a cup gets made">
      <div className="container-x">
        <SectionHeading eyebrow="05 · How it’s made" title="Four steps between the bean and the cup" text="None of this is secret. It just takes more time than most places are willing to spend." />

        <ol className="relative grid gap-12 lg:grid-cols-4 lg:gap-8">
          {/* rule that fills in as you scroll */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 hidden h-px bg-espresso/15 lg:block">
            <motion.div style={{ scaleX: line }} className="h-full origin-left bg-caramel" />
          </div>
          {steps.map((s, i) => {
            const Icon = icons[s.icon]
            return (
              <Reveal as="li" key={s.title} delay={i * 0.1} className="border-t border-espresso/15 pt-6 lg:border-t-0 lg:pt-10">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-4xl text-espresso/20">0{i + 1}</span>
                  <Icon className="h-5 w-5 text-caramel-600" strokeWidth={1.5} />
                </div>
                <h3 className="mt-6 font-serif text-2xl">{s.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-espresso/70">{s.text}</p>
                <p className="mt-5 text-xs uppercase tracking-[0.18em] text-caramel-600">{s.stat}</p>
              </Reveal>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
