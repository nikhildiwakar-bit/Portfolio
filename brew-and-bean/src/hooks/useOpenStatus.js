import { useEffect, useState } from 'react'
import { hours } from '../data/content'

/** Whether the café is open right now, and today's hours (refreshes every minute). */
export function useOpenStatus() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(t)
  }, [])
  const today = hours.find((h) => h.on.includes(now.getDay()))
  const h = now.getHours() + now.getMinutes() / 60
  return { today, open: today.open[0] <= h && h < today.open[1] }
}
