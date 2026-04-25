import { useState, useEffect } from 'react';

export function useMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    let debounceTimer = null;
    const check = () => {
      if (debounceTimer != null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        setIsMobile(window.innerWidth < breakpoint);
      }, 150);
    };
    check();
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('resize', check);
      if (debounceTimer != null) window.clearTimeout(debounceTimer);
    };
  }, [breakpoint]);

  return isMobile;
}
