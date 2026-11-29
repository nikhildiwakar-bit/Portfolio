import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { BRAND } from '../data/content'

/** Liquid-fill intro that drains upward to reveal the page. */
export default function Loader({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1900)
    return () => clearTimeout(t)
  }, [onDone])
  return (
    <motion.div className="fixed inset-0 z-[200] grid place-items-center bg-forest-950" initial={{ y: 0 }} exit={{ y: '-100%', borderBottomLeftRadius: '50% 12%', borderBottomRightRadius: '50% 12%' }} transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }} role="status" aria-label="Loading">
      <div className="text-center">
        <div className="relative mx-auto h-28 w-20 overflow-hidden rounded-b-3xl rounded-t-md border-2 border-white/40">
          <motion.div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-mango via-orange to-melon" initial={{ height: '0%' }} animate={{ height: '88%' }} transition={{ duration: 1.5, ease: 'easeInOut' }}>
            <svg className="wave-a absolute -top-2 left-0 h-3 w-[200%]" viewBox="0 0 200 10" preserveAspectRatio="none"><path d="M0 5Q12 0 25 5T50 5T75 5T100 5T125 5T150 5T175 5T200 5V10H0Z" fill="#FF7A1A" /></svg>
          </motion.div>
        </div>
        <motion.p className="mt-6 font-display text-2xl font-extrabold text-coconut" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          {BRAND.name}
        </motion.p>
      </div>
    </motion.div>
  )
}
