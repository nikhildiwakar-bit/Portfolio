import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, ChevronDown, Star } from 'lucide-react'
import CoffeeImage from './ui/CoffeeImage'
import CoffeeArt from './ui/CoffeeArt'
import Button from './ui/Button'
import { images } from '../data/content'

const fade = (delay) => ({
  initial: { opacity: 0, y: 36 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] },
})

export default function Hero() {
  const { scrollY } = useScroll()
  const imgY = useTransform(scrollY, [0, 700], [0, 90])

  return (
    <section id="home" className="grain relative isolate flex min-h-[100svh] items-center overflow-hidden bg-ink text-cream">
      <motion.div style={{ y: imgY }} className="absolute inset-0 -z-20">
        <CoffeeImage src={images.hero} art="hero" alt="" eager className="h-[115%] w-full" />
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/80 to-ink/20" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-transparent to-ink/60" />

      {/* floating decoration */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {[
          ['right-[8%] top-[22%]', 'h-14 w-14', '0s'],
          ['right-[30%] bottom-[16%]', 'h-9 w-9', '1.5s'],
          ['left-[46%] top-[16%] hidden sm:block', 'h-7 w-7', '3s'],
        ].map(([pos, size, delay], i) => (
          <div key={i} className={`absolute animate-float opacity-60 ${pos} ${size}`} style={{ animationDelay: delay }}>
            <CoffeeArt variant="beans" className="h-full w-full rounded-full" />
          </div>
        ))}
      </div>

      <div className="container-x relative grid gap-12 pb-24 pt-32 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <motion.p {...fade(0.1)} className="eyebrow !text-caramel-400 flex items-center gap-3">
            <span className="h-px w-10 bg-caramel" /> Small-batch specialty coffee
          </motion.p>
          <motion.h1 {...fade(0.25)} className="mt-6 font-serif text-5xl font-medium leading-[1.05] sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
            A Better Day Begins With <em className="text-caramel">Better</em> Coffee.
          </motion.h1>
          <motion.p {...fade(0.45)} className="mt-7 max-w-xl text-lg leading-relaxed text-cream/75">
            Ethically sourced beans, roasted fresh every morning and poured with care. Step into a quieter, warmer corner of your day.
          </motion.p>
          <motion.div {...fade(0.6)} className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Button href="#menu">
              Explore Our Menu <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button variant="outline" href="#story">Our Story</Button>
          </motion.div>
          <motion.dl {...fade(0.8)} className="mt-14 flex gap-10 border-t border-cream/15 pt-8">
            {[['12+', 'Origins'], ['48h', 'Roast to cup'], ['4.9', 'Guest rating']].map(([n, l]) => (
              <div key={l}>
                <dt className="font-serif text-3xl text-caramel">{n}</dt>
                <dd className="mt-1 text-xs uppercase tracking-[0.2em] text-cream/55">{l}</dd>
              </div>
            ))}
          </motion.dl>
        </div>

        <motion.div {...fade(0.9)} className="hidden lg:col-span-5 lg:block">
          <span className="mb-4 ml-auto block w-fit rounded-full border border-cream/20 bg-ink/60 px-4 py-1.5 text-xs backdrop-blur">Ethiopia · Single Origin</span>
          <div className="animate-float ml-auto w-72 rounded-2xl border border-cream/15 bg-ink/50 p-5 backdrop-blur-md">
            <div className="flex gap-0.5 text-caramel" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}
            </div>
            <p className="mt-3 font-serif text-lg leading-snug">“The best cup of coffee in the city. Period.”</p>
            <p className="mt-3 text-xs uppercase tracking-widest text-cream/50">— Weekend regular</p>
          </div>
        </motion.div>
      </div>

      <div className="absolute bottom-24 right-5 hidden rounded-2xl bg-cream px-5 py-3 text-espresso shadow-2xl sm:block lg:right-12">
        <p className="text-[10px] uppercase tracking-[0.2em] text-espresso/55">Today’s special</p>
        <p className="font-serif text-lg">Honey Lavender Latte</p>
      </div>

      <a href="#coffee" aria-label="Scroll to featured coffee" className="absolute bottom-7 left-1/2 hidden -translate-x-1/2 text-cream/60 transition hover:text-caramel sm:block">
        <ChevronDown className="h-6 w-6 animate-bounce" />
      </a>
    </section>
  )
}
