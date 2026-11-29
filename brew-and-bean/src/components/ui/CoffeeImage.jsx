import { useState } from 'react'
import CoffeeArt from './CoffeeArt'

/** Photo with an illustrated placeholder underneath; the photo fades in once loaded and is dropped if it fails. */
export default function CoffeeImage({ src, alt, art = 'espresso', className = '', imgClassName = '', eager = false }) {
  const [state, setState] = useState('loading')
  return (
    <div className={`relative overflow-hidden bg-espresso-800 ${className}`}>
      <CoffeeArt variant={art} className="absolute inset-0 h-full w-full" />
      {src && state !== 'error' && (
        <img
          src={src}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('ready')}
          onError={() => setState('error')}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${state === 'ready' ? 'opacity-100' : 'opacity-0'} ${imgClassName}`}
        />
      )}
    </div>
  )
}
