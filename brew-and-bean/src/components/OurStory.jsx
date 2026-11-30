import Reveal from './ui/Reveal'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'
import { images } from '../data/content'

const FACTS = [
  ['2012', 'Opened in Indiranagar'],
  ['Twice a week', 'Roasted in small batches'],
  ['Karnataka + Andhra', 'Where our coffee grows'],
]

export default function OurStory() {
  return (
    <section id="story" className="overflow-hidden bg-cream py-24 sm:py-32">
      <div className="container-x grid items-start gap-14 lg:grid-cols-12 lg:gap-20">
        <Reveal className="lg:col-span-5">
          <CoffeeImage src={images.beans} art="beans" alt="Roasted coffee beans floating in the air" scrollZoom className="aspect-[4/5] w-full rounded-md" position="50% 50%" />
        </Reveal>

        <div className="lg:col-span-7">
          <Reveal>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-600">02 · Our story</p>
            <h2 className="mt-4 font-serif text-4xl leading-[1.1] [text-wrap:balance] sm:text-5xl">We started with one roaster and a lot of mistakes.</h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-8 max-w-2xl space-y-5 text-lg leading-relaxed text-espresso/75">
            <p>Brew &amp; Bean opened in 2012 as a six-seat counter in Indiranagar. We had a second-hand roaster, a small grinder and no real idea what we were doing. Most of that first year of roasting was learning what not to do.</p>
            <p>Over time we got to know a few growers in Karnataka and Andhra Pradesh and began buying from them directly. We still roast in small batches, taste every one before it goes on the shelf, and throw out the ones that aren’t good enough.</p>
            <p>The shop is bigger now. The idea hasn’t changed much.</p>
          </Reveal>
          <Reveal delay={0.2}>
            <dl className="mt-10 grid gap-6 border-t border-espresso/20 pt-8 sm:grid-cols-3">
              {FACTS.map(([k, v]) => (
                <div key={k}>
                  <dt className="font-serif text-2xl text-espresso">{k}</dt>
                  <dd className="mt-1 text-sm text-espresso/60">{v}</dd>
                </div>
              ))}
            </dl>
            <Button variant="dark" href="#contact" className="mt-10">Come and visit</Button>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
