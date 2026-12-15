import { useEffect, useState } from 'react';

export function useInViewLazyMount(ref, options = {}) {
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (seen) return;
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          obs.disconnect();
        }
      },
      { rootMargin: '200px 0px', threshold: 0.1, ...options }
    );

    obs.observe(el);
    return () => obs.disconnect();
  }, [ref, seen, options.rootMargin, options.threshold]);

  return seen;
}
