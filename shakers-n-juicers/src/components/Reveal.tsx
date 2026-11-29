import { motion } from 'framer-motion'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/** Framer Motion scroll reveal */
export function Reveal({ children, delay = 0, y = 36, className = '', x = 0 }: { children: ReactNode; delay?: number; y?: number; x?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y, x }} whileInView={{ opacity: 1, y: 0, x: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

/** GSAP word-by-word masked heading. Wrap a word in *asterisks* to render it as a gradient accent. */
export function SplitHeading({ text, as: Tag = 'h2', className = '', accent = 'grad-text', id }: { text: string; as?: 'h1' | 'h2' | 'h3'; className?: string; accent?: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.sw > span', { yPercent: 115, rotate: 4, duration: 1.1, ease: 'power4.out', stagger: 0.07, scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true } })
    }, ref)
    return () => ctx.revert()
  }, [])
  const words = text.split(' ')
  return (
    <Tag ref={ref} id={id} className={className}>
      {words.map((w, i) => {
        const hl = w.startsWith('*') && w.endsWith('*')
        const word = hl ? w.slice(1, -1) : w
        return (
          <span key={i}>
            <span className="sw inline-block overflow-hidden pb-[.14em] -mb-[.14em] align-bottom">
              <span className={`inline-block ${hl ? accent : ''}`}>{word}</span>
            </span>{' '}
          </span>
        )
      })}
    </Tag>
  )
}

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <span className={`eyebrow ${dark ? 'border-white/25 text-mango bg-white/5' : 'border-orange/30 text-orange-600 bg-orange/5'}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {children}
    </span>
  )
}

export function Wave({ fill, flip = false, className = '' }: { fill: string; flip?: boolean; className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 ${flip ? 'top-0 rotate-180 -translate-y-px' : 'bottom-0 translate-y-px'} h-12 overflow-hidden sm:h-20 ${className}`} aria-hidden>
      <svg className="wave-a absolute bottom-0 left-0 h-full w-[200%]" viewBox="0 0 2400 100" preserveAspectRatio="none">
        <path d="M0 50 Q150 0 300 50 T600 50 T900 50 T1200 50 T1500 50 T1800 50 T2100 50 T2400 50 V100 H0Z" fill={fill} opacity=".5" />
      </svg>
      <svg className="wave-b absolute bottom-0 left-0 h-[85%] w-[200%]" viewBox="0 0 2400 100" preserveAspectRatio="none">
        <path d="M0 50 Q200 100 400 50 T800 50 T1200 50 T1600 50 T2000 50 T2400 50 V100 H0Z" fill={fill} />
      </svg>
    </div>
  )
}
