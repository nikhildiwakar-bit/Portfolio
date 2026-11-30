import Reveal from './ui/Reveal'
import CoffeeImage from './ui/CoffeeImage'
import Button from './ui/Button'
import { images } from '../data/content'

export default function OurStory() {
  return (
    <section id="story" className="overflow-hidden bg-cream py-24 sm:py-32">
      <div className="container-x grid items-center gap-14 lg:grid-cols-12 lg:gap-20">
        <div className="relative lg:col-span-6">
          <Reveal>
            <CoffeeImage src={images.floating} art="beans" alt="Roasted coffee beans floating in the air" scrollZoom className="aspect-[4/5] w-[82%] rounded-md" imgClassName="object-[50%_50%]" />
          </Reveal>
          <Reveal delay={0.2} className="absolute -bottom-10 right-0 w-[48%]">
            <CoffeeImage src={images.interior} art="cappuccino" alt="The counter and espresso machine at Brew & Bean" className="aspect-square rounded-md border-[6px] border-cream shadow-xl shadow-espresso/20" imgClassName="object-[48%_60%]" />
          </Reveal>
        </div>

        <div className="lg:col-span-6">
          <Reveal>
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-600">02 · Our story</p>
            <h2 className="mt-4 font-serif text-4xl leading-[1.1] sm:text-5xl">We started with one roaster and a lot of mistakes.</h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-8 space-y-5 text-lg leading-relaxed text-espresso/75">
            <p>Brew &amp; Bean opened in 2012 as a six-seat counter in Indiranagar. We had a second-hand roaster, a small grinder and no real idea what we were doing. Most of that first year of roasting was learning what not to do.</p>
            <p>Over time we got to know a few growers in Karnataka and Andhra Pradesh and began buying from them directly. We still roast in small batches, taste every one before it goes on the shelf, and throw out the ones that aren’t good enough.</p>
            <p>The shop is bigger now. The idea hasn’t changed much.</p>
          </Reveal>
          <Reveal delay={0.2} className="mt-10">
            <Button variant="dark" href="#contact">Come and visit</Button>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
