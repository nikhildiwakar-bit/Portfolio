import { motion } from 'framer-motion'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/** Framer Motion scroll reveal */
export function Reveal({ children, delay = 0, y = 28, className = '' }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

/** GSAP word-by-word masked heading. Wrap a word in *asterisks* for the italic accent. */
export function SplitHeading({ text, as: Tag = 'h2', className = '', accent = 'italic text-melon', id }: { text: string; as?: 'h1' | 'h2' | 'h3'; className?: string; accent?: string; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.sw > span', { yPercent: 110, duration: 1, ease: 'power4.out', stagger: 0.06, scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true } })
    }, ref)
    return () => ctx.revert()
  }, [])
  return (
    <Tag ref={ref} id={id} className={className}>
      {text.split(' ').map((w, i) => {
        const hl = w.startsWith('*') && w.endsWith('*')
        return (
          <span key={i}>
            <span className="sw inline-block overflow-hidden pb-[.16em] -mb-[.16em] pr-[.04em] align-bottom">
              <span className={`inline-block ${hl ? accent : ''}`}>{hl ? w.slice(1, -1) : w}</span>
            </span>{' '}
          </span>
        )
      })}
    </Tag>
  )
}

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <span className={`eyebrow ${dark ? 'eyebrow-dark' : ''}`}>{children}</span>
}
