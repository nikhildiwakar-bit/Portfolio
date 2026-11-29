import { useEffect, useState } from 'react'

/** Returns the id of the section currently under the header; ids may be in any order. */
export function useScrollSpy(ids) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY + 140
      let current = ids[0]
      let best = -Infinity
      for (const id of ids) {
        const top = document.getElementById(id)?.offsetTop
        if (top !== undefined && top <= y && top > best) {
          best = top
          current = id
        }
      }
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) current = 'contact'
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ids])
  return active
}
