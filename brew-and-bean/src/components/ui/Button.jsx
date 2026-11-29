const variants = {
  primary: 'bg-caramel text-ink hover:bg-caramel-400 shadow-lg shadow-caramel/20',
  dark: 'bg-espresso text-cream hover:bg-espresso-700',
  outline: 'border border-cream/40 text-cream hover:bg-cream hover:text-espresso',
  outlineDark: 'border border-espresso/30 text-espresso hover:bg-espresso hover:text-cream',
}

export default function Button({ variant = 'primary', href, className = '', children, ...rest }) {
  const cls = `group inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-medium tracking-wide transition-all duration-300 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${className}`
  return href ? (
    <a href={href} className={cls} {...rest}>{children}</a>
  ) : (
    <button type="button" className={cls} {...rest}>{children}</button>
  )
}
