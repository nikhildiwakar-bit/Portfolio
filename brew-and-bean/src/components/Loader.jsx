import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BeanMark } from './ui/Logo'

/** Brief branded splash while fonts/images settle — also the page's entrance transition. */
export default function Loader() {
  const [show, setShow] = useState(true)

  useEffect(() => {
    const start = performance.now()
    const done = () => setTimeout(() => setShow(false), Math.max(0, 1100 - (performance.now() - start)))
    if (document.readyState === 'complete') done()
    else window.addEventListener('load', done, { once: true })
    const safety = setTimeout(() => setShow(false), 2200)
    return () => {
      window.removeEventListener('load', done)
      clearTimeout(safety)
    }
  }, [])

  useEffect(() => {
    document.body.style.overflow = show ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [show])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="loader"
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          style={{ clipPath: 'inset(0 0 0% 0)' }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ink text-cream"
          role="status"
          aria-label="Loading Brew & Bean"
        >
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }}>
            <BeanMark className="h-14 w-14 text-caramel" />
          </motion.div>
          <p className="mt-6 font-serif text-2xl tracking-[0.25em]">BREW <span className="text-caramel">&amp;</span> BEAN</p>
          <div className="mt-8 h-px w-40 overflow-hidden bg-cream/15">
            <motion.div initial={{ x: '-100%' }} animate={{ x: '100%' }} transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }} className="h-full w-1/2 bg-caramel" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
