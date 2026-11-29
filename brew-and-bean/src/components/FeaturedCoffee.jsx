import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Plus } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import Reveal from './ui/Reveal'
import CoffeeImage from './ui/CoffeeImage'
import { products } from '../data/content'
import { money, useCart } from '../context/CartContext'

function ProductCard({ product, index }) {
  const { add } = useCart()
  const [added, setAdded] = useState(false)

  const onAdd = () => {
    add(product)
    setAdded(true)
    setTimeout(() => setAdded(false), 1400)
  }

  return (
    <Reveal delay={index * 0.1}>
      <motion.article whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-cream shadow-sm ring-1 ring-espresso/10 transition-shadow duration-500 hover:shadow-2xl hover:shadow-espresso/20">
        <div className="relative aspect-[4/5] overflow-hidden">
          <CoffeeImage src={product.img} art={product.art} alt={`${product.name} in a ceramic cup`} className="h-full w-full" imgClassName="transition-transform duration-[1200ms] group-hover:scale-110" />
          <span className="absolute left-4 top-4 rounded-full bg-ink/70 px-3 py-1 text-[11px] font-medium uppercase tracking-widest text-cream backdrop-blur">{product.tag}</span>
        </div>
        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-serif text-2xl leading-tight">{product.name}</h3>
            <span className="font-serif text-xl text-caramel-600">{money(product.price)}</span>
          </div>
          <p className="mt-3 flex-1 text-sm leading-relaxed text-espresso/70">{product.description}</p>
          <button
            type="button"
            onClick={onAdd}
            className={`mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-medium transition-all duration-300 active:scale-[0.97] ${added ? 'bg-olive text-cream' : 'bg-espresso text-cream hover:bg-caramel hover:text-ink'}`}
          >
            {added ? <><Check className="h-4 w-4" /> Added</> : <><Plus className="h-4 w-4" /> Add to Cart</>}
          </button>
        </div>
      </motion.article>
    </Reveal>
  )
}

export default function FeaturedCoffee() {
  return (
    <section id="coffee" className="bg-cream-50 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="Featured Coffee" title="Crafted for the Ritual" text="Four signatures our guests return for — each one dialled in daily by our baristas." />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
        </div>
      </div>
    </section>
  )
}
