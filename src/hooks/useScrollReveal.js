import { useEffect } from 'react';

export default function useScrollReveal(ref, options = {}) {
  const { threshold = 0.01, rootMargin = '0px 0px -16px 0px' } = options;

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    const elements = Array.from(container.querySelectorAll('.scroll-reveal'));
    if (elements.length === 0) return;

    const revealVisibleOrPassed = () => {
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
      let remaining = 0;
      for (const el of elements) {
        if (el.classList.contains('visible')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportHeight * 0.98) {
          el.classList.add('visible');
        } else {
          remaining++;
        }
      }
      return remaining;
    };

    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('visible'));
      return;
    }

    let rafId = null;
    let observer = null;

    const teardownListeners = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener('scroll', handleViewportChange);
      window.removeEventListener('resize', handleViewportChange);
      if (observer) {
        observer.disconnect();
      }
    };

    const handleViewportChange = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const left = revealVisibleOrPassed();
        if (left === 0) {
          teardownListeners();
        }
      });
    };

    observer = new IntersectionObserver(
      (entries, obs) => {
        let revealedAny = false;
        const vh = window.innerHeight || document.documentElement.clientHeight;
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= vh) {
            entry.target.classList.add('visible');
            obs.unobserve(entry.target);
            revealedAny = true;
          }
        }
        if (revealedAny && elements.every((el) => el.classList.contains('visible'))) {
          teardownListeners();
        }
      },
      {
        root: null,
        rootMargin,
        threshold,
      }
    );

    const remainingAfterInit = revealVisibleOrPassed();
    for (const el of elements) {
      if (!el.classList.contains('visible')) {
        observer.observe(el);
      }
    }

    if (remainingAfterInit > 0) {
      window.addEventListener('scroll', handleViewportChange, { passive: true });
      window.addEventListener('resize', handleViewportChange, { passive: true });
    } else {
      observer.disconnect();
    }

    return teardownListeners;
  }, [ref, rootMargin, threshold]);
}
