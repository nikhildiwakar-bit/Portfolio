import { useEffect, type RefObject } from 'react';

export function useClickOutside(refs: RefObject<HTMLElement>[], onOutside: () => void, active = true) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (refs.every((r) => r.current && !r.current.contains(target))) onOutside();
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [refs, onOutside, active]);
}
