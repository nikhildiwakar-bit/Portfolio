import Reveal from './ui/Reveal'
import Button from './ui/Button'
import CoffeeImage from './ui/CoffeeImage'
import { images, PROMO } from '../data/content'
import { useCart } from '../context/CartContext'

export default function SpecialOffer() {
  const { applyPromo, promo, setOpen, notify } = useCart()

  const claim = () => {
    applyPromo()
    notify(promo ? `${PROMO.code} is already applied` : `${PROMO.code} applied: ${PROMO.percent}% off your order`)
    document.getElementById('coffee')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section className="bg-cream px-5 pb-24 sm:px-8 lg:px-12">
      <Reveal className="relative mx-auto max-w-7xl overflow-hidden rounded-md bg-espresso-900 text-cream">
        <CoffeeImage src={images.beans} art="beans" alt="" scrollZoom className="absolute inset-0 h-full w-full opacity-40" imgClassName="object-[50%_30%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-espresso-900 via-espresso-900/90 to-espresso-900/30" />
        <div className="relative px-7 py-16 sm:px-14 sm:py-20 lg:max-w-3xl lg:px-16">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-caramel-400">First online order</p>
          <h2 className="mt-4 font-serif text-4xl leading-[1.1] sm:text-5xl">
            Your favourite coffee, <em className="text-caramel">your perfect moment.</em>
          </h2>
          <p className="mt-6 max-w-lg text-lg text-cream/70">
            Take {PROMO.percent}% off with code <span className="font-medium text-cream">{PROMO.code}</span>. Delivery is free on orders above ₹499.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button onClick={claim}>{promo ? 'Code applied' : `Use code ${PROMO.code}`}</Button>
            {promo && <Button variant="outline" onClick={() => setOpen(true)}>View cart</Button>}
          </div>
        </div>
      </Reveal>
    </section>
  )
}
