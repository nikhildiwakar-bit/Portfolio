const items = ['Fresh Juices', 'Fruit Shakes', 'Cold Coco', 'Watermelon', 'Coconut Rajwadi', 'Fruit Bowls', 'Creams & Desserts', 'Dine-in', 'Takeaway', 'Home Delivery']

export default function Marquee() {
  const row = [...items, ...items]
  return (
    <div className="overflow-hidden bg-forest py-4 text-coconut" aria-hidden>
      <div className="marquee-track flex items-center gap-10 whitespace-nowrap font-display text-xl italic sm:text-2xl">
        {[...row, ...row].map((t, i) => <span key={i} className="flex items-center gap-10">{t}<span className="h-1.5 w-1.5 rounded-full bg-mango" /></span>)}
      </div>
    </div>
  )
}
