import { ExternalLink, Star } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { BRAND, LINKS } from '../data/content'
import { Eyebrow, Reveal, SplitHeading, Wave } from './Reveal'

gsap.registerPlugin(ScrollTrigger)

export default function Reviews() {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const o = { r: 0, n: 0 }
      gsap.to(o, { r: BRAND.rating, n: BRAND.ratingCount, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: root.current, start: 'top 65%', once: true },
        onUpdate: () => {
          const a = root.current?.querySelector('.cnt-r'), b = root.current?.querySelector('.cnt-n')
          if (a) a.textContent = o.r.toFixed(1)
          if (b) b.textContent = String(Math.round(o.n))
        } })
      gsap.fromTo('.star-fill', { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'power3.out', stagger: 0.15, scrollTrigger: { trigger: root.current, start: 'top 65%', once: true } })
    }, root)
    return () => ctx.revert()
  }, [])

  // 3.1 → three full stars + 10% of the fourth
  const fills = [1, 1, 1, BRAND.rating - 3, 0]

  return (
    <section id="reviews" ref={root} className="section-pad relative overflow-hidden bg-forest-950 text-coconut" aria-labelledby="reviews-title">
      <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange/20 blur-[140px]" />
      <div className="container-x relative">
        <div className="mx-auto max-w-3xl text-center">
          <Reveal><Eyebrow dark>Customer reviews</Eyebrow></Reveal>
          <SplitHeading id="reviews-title" text="What Google *Says*" className="mt-5 text-4xl font-extrabold sm:text-6xl" />
        </div>
        <Reveal delay={0.1} className="mx-auto mt-12 max-w-2xl">
          <div className="glass rounded-[36px] p-8 text-center sm:p-12">
            <p className="font-display text-8xl font-extrabold leading-none sm:text-[9rem]"><span className="grad-text cnt-r">3.1</span><span className="text-4xl text-coconut/50 sm:text-5xl"> / 5</span></p>
            <div className="mt-6 flex justify-center gap-1.5" role="img" aria-label={`${BRAND.rating} out of 5 stars`}>
              {fills.map((f, i) => (
                <span key={i} className="relative inline-block h-8 w-8">
                  <Star size={32} className="absolute inset-0 text-white/25" />
                  <span className="absolute inset-0 overflow-hidden" style={{ width: `${f * 100}%` }}>
                    <span className="star-fill block h-full w-8 origin-left"><Star size={32} className="fill-mango text-mango" /></span>
                  </span>
                </span>
              ))}
            </div>
            <p className="mt-5 text-lg text-coconut/80"><b className="cnt-n text-coconut">106</b> Google reviews</p>
            <p className="mx-auto mt-3 max-w-md text-sm text-coconut/55">This is the shop's public rating on Google. Read what guests have written, and share your own experience.</p>
            <a href={LINKS.reviews} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-8">Read reviews on Google <ExternalLink size={16} /></a>
          </div>
        </Reveal>
      </div>
      <Wave fill="#FFF8EC" />
    </section>
  )
}
