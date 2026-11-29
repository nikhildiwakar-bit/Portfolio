import Reveal from './ui/Reveal'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'
import { images } from '../data/content'

export default function OurStory() {
  return (
    <section id="story" className="overflow-hidden bg-beige-300/50 py-24 sm:py-32">
      <div className="container-x grid items-center gap-16 lg:grid-cols-12">
        <div className="relative lg:col-span-6">
          <Reveal>
            <CoffeeImage src={images.story1} art="beans" alt="Freshly roasted coffee beans" scrollZoom className="aspect-[4/5] w-[78%] rounded-t-[999px] rounded-b-3xl shadow-2xl shadow-espresso/30" />
          </Reveal>
          <Reveal delay={0.2} className="absolute -bottom-8 right-0 w-[52%]">
            <CoffeeImage src={images.story2} art="cappuccino" alt="Barista pouring a latte" className="aspect-square rounded-3xl border-[6px] border-beige-300 shadow-2xl shadow-espresso/30" />
          </Reveal>
          <Reveal delay={0.35} className="absolute left-[58%] top-6 hidden sm:block">
            <div className="grid h-28 w-28 rotate-6 place-items-center rounded-full bg-olive text-center text-cream shadow-xl">
              <div><p className="font-serif text-3xl leading-none">2012</p><p className="mt-1 text-[10px] uppercase tracking-[0.2em]">Est.</p></div>
            </div>
          </Reveal>
        </div>

        <div className="lg:col-span-6 lg:pl-8">
          <Reveal>
            <p className="eyebrow">Our Story</p>
            <h2 className="mt-4 font-serif text-4xl leading-tight sm:text-5xl">Born from a love of the <em className="text-caramel-600">perfect cup</em>.</h2>
            <span className="mt-6 block h-px w-16 bg-caramel" />
          </Reveal>
          <Reveal delay={0.1} className="mt-8 space-y-5 text-lg leading-relaxed text-espresso/75">
            <p className="first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-6xl first-letter:leading-[0.85] first-letter:text-caramel-600">
              Brew &amp; Bean started in 2012 with a second-hand roaster, a borrowed counter and one stubborn belief: great coffee deserves patience. We walk the farms, taste every lot and pay growers well for the beans they spend a year perfecting.
            </p>
            <p>Back in our roastery, we roast in small batches and slowly, chasing sweetness over smoke. Then our baristas take over — measuring, tasting and pouring by hand until every cup is something we would proudly serve a friend.</p>
          </Reveal>
          <Reveal delay={0.2} className="mt-10 grid grid-cols-3 gap-6 border-y border-espresso/15 py-8">
            {[['100%', 'Traceable beans'], ['12', 'Partner farms'], ['0', 'Shortcuts taken']].map(([n, l]) => (
              <div key={l}><p className="font-serif text-3xl text-caramel-600 sm:text-4xl">{n}</p><p className="mt-1 text-xs uppercase tracking-widest text-espresso/60">{l}</p></div>
            ))}
          </Reveal>
          <Reveal delay={0.3} className="mt-10">
            <Button variant="dark" href="#contact">Visit the café</Button>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
