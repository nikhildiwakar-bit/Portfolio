import { ExternalLink, Instagram, Star } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { BRAND, LINKS } from '../data/content'
import { Eyebrow, Reveal, SplitHeading } from './Reveal'

gsap.registerPlugin(ScrollTrigger)

export default function Reviews() {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const o = { r: 0, n: 0 }
      gsap.to(o, { r: BRAND.rating, n: BRAND.ratingCount, duration: 1.8, ease: 'power2.out', scrollTrigger: { trigger: root.current, start: 'top 65%', once: true },
        onUpdate: () => {
          const a = root.current?.querySelector('.cnt-r'), b = root.current?.querySelector('.cnt-n')
          if (a) a.textContent = o.r.toFixed(1)
          if (b) b.textContent = String(Math.round(o.n))
        } })
      gsap.fromTo('.star-fill', { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.out', stagger: 0.12, scrollTrigger: { trigger: root.current, start: 'top 65%', once: true } })
    }, root)
    return () => ctx.revert()
  }, [])

  const fills = [1, 1, 1, BRAND.rating - 3, 0] // 3.1 → three full stars + 10% of the fourth

  return (
    <section id="reviews" ref={root} className="section-pad bg-paper" aria-labelledby="reviews-title">
      <div className="container-x grid items-center gap-12 lg:grid-cols-2">
        <div>
          <Reveal><Eyebrow>Customer reviews</Eyebrow></Reveal>
          <SplitHeading id="reviews-title" text="What Google *says*" className="mt-4 text-4xl font-semibold leading-[1.05] text-forest sm:text-6xl" />
          <Reveal delay={0.1}><p className="mt-6 max-w-md text-lg leading-relaxed text-ink/70">This is the shop’s public rating on Google. Read what guests have written — and if you’ve visited, tell us how we did.</p></Reveal>
          <Reveal delay={0.2} className="mt-8 flex flex-wrap gap-3">
            <a href={LINKS.reviews} target="_blank" rel="noopener noreferrer" className="btn btn-primary">Read reviews on Google <ExternalLink size={15} /></a>
            <a href={BRAND.zomatoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">View on Zomato <ExternalLink size={15} /></a>
            <a href={BRAND.instagramUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline"><Instagram size={16} /> @{BRAND.instagramHandle}</a>
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <div className="paper rounded-[28px] bg-coconut p-8 text-center ring-1 ring-ink/5 sm:p-12">
            <p className="font-display text-[7.5rem] font-semibold leading-none text-forest sm:text-[9rem]"><span className="cnt-r">3.1</span><span className="text-4xl font-normal text-ink/35 sm:text-5xl"> / 5</span></p>
            <div className="mt-5 flex justify-center gap-1.5" role="img" aria-label={`${BRAND.rating} out of 5 stars`}>
              {fills.map((f, i) => (
                <span key={i} className="relative inline-block h-8 w-8">
                  <Star size={32} className="absolute inset-0 text-ink/15" />
                  <span className="absolute inset-0 overflow-hidden" style={{ width: `${f * 100}%` }}>
                    <span className="star-fill block h-full w-8 origin-left"><Star size={32} className="fill-mango text-mango" /></span>
                  </span>
                </span>
              ))}
            </div>
            <p className="mt-5 text-lg text-ink/70"><b className="cnt-n text-forest">106</b> Google reviews</p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
