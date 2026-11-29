import { useRef } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import { Armchair, Coffee, Flame, Leaf } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import CoffeeImage from './ui/CoffeeImage'
import { experience, images } from '../data/content'
import { usePrefersReducedMotion } from '../hooks/useMedia'

const icons = { Flame, Coffee, Leaf, Armchair }

export default function Experience() {
  const ref = useRef(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const bgY = useTransform(scrollYProgress, [0, 1], ['-8%', '8%'])

  return (
    <section ref={ref} className="relative isolate overflow-hidden bg-ink py-24 text-cream sm:py-32" aria-label="Inside the café">
      <motion.div style={reduced ? undefined : { y: bgY }} className="absolute inset-x-0 -top-[10%] -z-20 h-[120%]">
        <CoffeeImage src={images.interior} art="beans" alt="" scrollZoom className="h-full w-full" imgClassName="object-[50%_35%]" />
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-ink/80" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink via-transparent to-ink" />

      <div className="container-x relative">
        <SectionHeading light eyebrow="06 · Inside the café" title="What you’ll find when you walk in" text="A small place with a roaster in the back, a counter up front and not much else getting in the way." />

        <ul className="grid border-y border-cream/15 sm:grid-cols-2 lg:grid-cols-4">
          {experience.map((e, i) => {
            const Icon = icons[e.icon]
            return (
              <Reveal as="li" key={e.title} delay={i * 0.08} className="border-cream/15 p-7 sm:odd:border-r lg:border-r lg:last:border-r-0 [&:nth-child(-n+2)]:sm:border-b lg:[&:nth-child(-n+2)]:border-b-0">
                <Icon className="h-6 w-6 text-caramel" strokeWidth={1.4} />
                <h3 className="mt-8 font-serif text-2xl">{e.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-cream/65">{e.text}</p>
              </Reveal>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
