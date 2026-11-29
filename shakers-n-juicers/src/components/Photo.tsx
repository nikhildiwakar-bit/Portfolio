import { photo } from '../data/content'

/** A photo shown at its natural aspect ratio — never cropped. */
export function Photo({ name, alt, className = '', eager = false, sizes }: { name: string; alt: string; className?: string; eager?: boolean; sizes?: string }) {
  const p = photo(name)
  return <img src={p.src} width={p.w} height={p.h} alt={alt} sizes={sizes} loading={eager ? 'eager' : 'lazy'} decoding="async" className={`block h-auto w-full ${className}`} />
}

/**
 * Fixed-ratio frame that shows the WHOLE photo (object-contain) over a blurred copy of itself,
 * so rows of cards stay even without cropping any picture.
 */
export function FramedPhoto({ name, alt, ratio = '4/5', className = '' }: { name: string; alt: string; ratio?: string; className?: string }) {
  const p = photo(name)
  return (
    <div className={`relative overflow-hidden bg-[#efe4d2] ${className}`} style={{ aspectRatio: ratio }}>
      <img src={p.src} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-80 blur-2xl" />
      <img src={p.src} width={p.w} height={p.h} alt={alt} loading="lazy" decoding="async" className="relative z-[1] h-full w-full object-contain" />
    </div>
  )
}
