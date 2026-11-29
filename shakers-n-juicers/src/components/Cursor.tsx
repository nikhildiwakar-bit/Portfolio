import { useEffect, useRef } from 'react'
import { gsap } from 'gsap'

/** Interactive cursor ring (fine pointers only). Grows over links/buttons, shows a label on [data-cursor]. */
export default function Cursor() {
  const dot = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const dx = gsap.quickTo(dot.current, 'x', { duration: 0.1 }), dy = gsap.quickTo(dot.current, 'y', { duration: 0.1 })
    const rx = gsap.quickTo(ring.current, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(ring.current, 'y', { duration: 0.45, ease: 'power3' })
    const move = (e: PointerEvent) => { dx(e.clientX - 4); dy(e.clientY - 4); rx(e.clientX - 22); ry(e.clientY - 22) }
    const over = (e: PointerEvent) => {
      const t = (e.target as HTMLElement).closest('a,button,input,textarea,[data-cursor]') as HTMLElement | null
      const txt = t?.dataset.cursor
      if (label.current) label.current.textContent = txt || ''
      gsap.to(ring.current, { scale: txt ? 2.1 : t ? 1.6 : 1, backgroundColor: t ? 'rgba(255,122,26,.18)' : 'rgba(255,122,26,0)', duration: 0.3 })
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerover', over, { passive: true })
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerover', over) }
  }, [])
  return (
    <>
      <div ref={ring} className="cursor-ring grid h-11 w-11 place-items-center border border-orange/80 mix-blend-normal" aria-hidden>
        <span ref={label} className="text-[6px] font-bold uppercase tracking-wider text-forest-900" />
      </div>
      <div ref={dot} className="cursor-dot h-2 w-2 bg-orange" aria-hidden />
    </>
  )
}
