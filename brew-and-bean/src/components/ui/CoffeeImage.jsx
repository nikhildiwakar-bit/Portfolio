import { useRef, useState } from 'react'
import { motion, useScroll, useTransform } from 'framer-motion'
import CoffeeArt from './CoffeeArt'
import { usePrefersReducedMotion } from '../../hooks/useMedia'

/**
 * Photo with an illustrated placeholder underneath; the photo fades in once loaded and is dropped if it fails.
 * `scrollZoom` slowly zooms the image while it crosses the viewport.
 */
export default function CoffeeImage({ src, alt, art = 'espresso', className = '', imgClassName = '', eager = false, scrollZoom = false, position }) {
  const [state, setState] = useState('loading')
  const root = useRef(null)
  const reduced = usePrefersReducedMotion()
  const { scrollYProgress } = useScroll({ target: root, offset: ['start end', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1.2, 1.02])
  const zoom = scrollZoom && !reduced ? { scale } : undefined

  return (
    <div ref={root} className={`${/\babsolute\b/.test(className) ? '' : 'relative'} overflow-hidden bg-espresso-800 ${className}`}>
      <motion.div style={zoom} className="absolute inset-0">
        <CoffeeArt variant={art} className="absolute inset-0 h-full w-full" />
        {src && state !== 'error' && (
          <img
            src={src}
            alt={alt}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            style={position ? { objectPosition: position } : undefined}
            onLoad={() => setState('ready')}
            onError={() => setState('error')}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${state === 'ready' ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
          />
        )}
      </motion.div>
    </div>
  )
}
