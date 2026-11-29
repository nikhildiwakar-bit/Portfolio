import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { img, PRODUCTS } from '../data/content'
import { scrollToId } from '../lib/scroll'
import { Eyebrow, SplitHeading, Wave } from './Reveal'
import { FruitArt, type FruitKind } from './FruitArt'

gsap.registerPlugin(ScrollTrigger)
const slides = PRODUCTS.filter((p) => p.featured && p.image)
const fruitFor: FruitKind[] = ['melon', 'glass', 'lime', 'strawberry']
const bg = ['#FF3D5A', '#B5651D', '#7BBF1E', '#FF7A1A']

export default function Signature() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const mm = gsap.matchMedia()
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const s = gsap.utils.toArray<HTMLElement>('.sig-slide')
      const glows = gsap.utils.toArray<HTMLElement>('.sig-glow')
      gsap.set(s.slice(1), { autoAlpha: 0 })
      gsap.set(glows.slice(1), { autoAlpha: 0 })
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, scrollTrigger: { trigger: root.current, start: 'top top', end: `+=${slides.length * 90}%`, pin: true, scrub: 0.6, anticipatePin: 1 } })
      s.forEach((el, i) => {
        if (i === 0) return
        const prev = s[i - 1]
        tl.to(prev.querySelector('.sig-text'), { y: -60, autoAlpha: 0, duration: 0.5 }, i)
          .to(prev.querySelector('.sig-photo'), { yPercent: -18, rotate: -8, scale: 0.85, autoAlpha: 0, duration: 0.6 }, i)
          .to(glows[i - 1], { autoAlpha: 0, duration: 0.6 }, i)
          .to(glows[i], { autoAlpha: 1, duration: 0.6 }, i)
          .set(prev, { autoAlpha: 0 }, i + 0.6)
          .set(el, { autoAlpha: 1 }, i - 0.01)
          .fromTo(el.querySelector('.sig-text'), { y: 70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5 }, i + 0.35)
          .fromTo(el.querySelector('.sig-photo'), { yPercent: 22, rotate: 8, scale: 0.85, autoAlpha: 0 }, { yPercent: 0, rotate: 0, scale: 1, autoAlpha: 1, duration: 0.6 }, i + 0.25)
      })
      tl.fromTo('.sig-progress', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: slides.length - 1 }, 0)
    })
    mm.add('(max-width: 1023px)', () => {
      gsap.utils.toArray<HTMLElement>('.sig-slide').forEach((el) => {
        gsap.from(el.querySelectorAll('.sig-photo,.sig-text'), { y: 60, autoAlpha: 0, duration: 1, stagger: 0.15, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 80%', once: true } })
      })
    })
    gsap.utils.toArray<HTMLElement>('.sig-fruit').forEach((el, i) => {
      gsap.to(el, { yPercent: (i % 2 ? -1 : 1) * 40, rotate: i % 2 ? 40 : -40, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } })
    })
    return () => mm.revert()
  }, [])

  return (
    <section id="signature" ref={root} className="relative overflow-hidden bg-forest-950 text-coconut lg:h-screen" aria-labelledby="sig-title">
      {/* animated gradient background, one glow per slide */}
      <div className="absolute inset-0 bg-[linear-gradient(120deg,#041A14,#0B3B2E,#041A14)]" style={{ backgroundSize: '300% 300%', animation: 'bgshift 18s ease infinite' }} />
      {slides.map((s, i) => (
        <div key={s.id} className="sig-glow absolute inset-0" style={{ background: `radial-gradient(circle at 72% 50%, ${bg[i % bg.length]}55 0%, transparent 55%)` }} />
      ))}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {(['orange', 'strawberry', 'lime', 'mango', 'melon'] as FruitKind[]).map((k, i) => (
          <div key={k} className="sig-fruit absolute opacity-70" style={{ left: `${[6, 88, 44, 93, 2][i]}%`, top: `${[12, 18, 88, 70, 76][i]}%` }}>
            <FruitArt kind={k} size={[70, 90, 60, 80, 100][i]} className="float" style={{ ['--d' as string]: `${5 + i}s` }} />
          </div>
        ))}
      </div>

      <div className="container-x relative z-10 pt-24 lg:absolute lg:inset-x-0 lg:top-20 lg:pt-0">
        <Eyebrow dark>Signature drinks</Eyebrow>
        <SplitHeading id="sig-title" as="h2" text="Made *Fresh.* Served with Love." className="mt-4 text-4xl font-extrabold leading-[1.02] sm:text-6xl" />
      </div>

      <div className="relative lg:h-full">
        {slides.map((p, i) => (
          <div key={p.id} className="sig-slide container-x relative grid items-center gap-8 py-14 lg:absolute lg:inset-0 lg:grid-cols-2 lg:gap-16 lg:py-0 lg:pt-28">
            <div className="sig-text order-2 lg:order-1">
              <p className="font-display text-7xl font-extrabold text-white/10 sm:text-8xl">0{i + 1}</p>
              <h3 className="-mt-4 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{p.name}</h3>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-coconut/75">{p.blurb}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => scrollToId('menu')} className="btn btn-primary">Order from the menu</button>
                <button onClick={() => scrollToId('location')} className="btn btn-glass">Find the shop</button>
              </div>
            </div>
            <div className="order-1 grid place-items-center lg:order-2">
              <div className="sig-photo relative" style={{ perspective: 900 }}>
                <div className="absolute -inset-6 rounded-[50%] opacity-60 blur-3xl" style={{ background: p.accent }} />
                <div className="relative w-[240px] overflow-hidden rounded-t-[140px] rounded-b-[36px] border-4 border-white/15 shadow-[0_50px_80px_-30px_rgba(0,0,0,.8)] sm:w-[290px] lg:w-[330px]" style={{ aspectRatio: '4/5', transform: 'rotateY(-8deg) rotateX(3deg)' }}>
                  <img src={img(p.image!)} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                  <svg className="wave-a absolute bottom-0 left-0 h-10 w-[200%]" viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden><path d="M0 10Q12 0 25 10T50 10T75 10T100 10T125 10T150 10T175 10T200 10V20H0Z" fill={p.accent} opacity=".85" /></svg>
                </div>
                <FruitArt kind={fruitFor[i % fruitFor.length]} size={84} className="float absolute -right-6 -top-4 drop-shadow-xl" />
                <FruitArt kind="drop" size={38} className="float absolute -left-6 bottom-16" style={{ ['--d' as string]: '4s' }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="absolute bottom-6 left-1/2 hidden h-1 w-56 -translate-x-1/2 overflow-hidden rounded bg-white/15 lg:block" aria-hidden><div className="sig-progress h-full origin-left bg-gradient-to-r from-mango to-melon" /></div>
      <Wave fill="#FFF8EC" className="lg:hidden" />
    </section>
  )
}
