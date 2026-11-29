import { Gift } from 'lucide-react'
import Reveal from './ui/Reveal'
import Button from './ui/Button'
import CoffeeImage from './ui/CoffeeImage'
import { images, PROMO } from '../data/content'
import { useCart } from '../context/CartContext'

export default function SpecialOffer() {
  const { applyPromo, promo, setOpen, notify } = useCart()

  const claim = () => {
    applyPromo()
    notify(promo ? `${PROMO.code} is already applied to your cart` : `${PROMO.code} unlocked — ${PROMO.percent}% off your order`)
    document.getElementById('coffee')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section className="px-5 py-12 sm:px-8 lg:px-12">
      <Reveal className="grain relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-espresso-900 text-cream sm:rounded-[3rem]">
        <CoffeeImage src={images.offer} art="latte" alt="" scrollZoom className="absolute inset-0 h-full w-full opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-r from-espresso-900 via-espresso-900/85 to-transparent" />
        <div className="relative px-7 py-16 sm:px-14 sm:py-24 lg:max-w-3xl lg:px-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-caramel/40 bg-caramel/10 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.22em] text-caramel-400">
            <Gift className="h-3.5 w-3.5" /> Limited-time offer
          </span>
          <h2 className="mt-6 font-serif text-4xl leading-tight sm:text-5xl lg:text-6xl">
            Your Favorite Coffee, <em className="text-caramel">Your Perfect Moment.</em>
          </h2>
          <p className="mt-6 max-w-xl text-lg text-cream/75">
            Enjoy <strong className="font-semibold text-cream">{PROMO.percent}% off</strong> your first online order. Use code <span className="rounded bg-cream/10 px-2 py-0.5 font-mono text-caramel-400">{PROMO.code}</span> at checkout. Free delivery on orders above ₹499.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Button onClick={claim}>{promo ? 'Offer applied ✓' : 'Claim My Offer'}</Button>
            {promo && <Button variant="outline" onClick={() => setOpen(true)}>View cart</Button>}
          </div>
        </div>
      </Reveal>
    </section>
  )
}
