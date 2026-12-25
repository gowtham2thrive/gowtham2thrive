import { useEffect, useRef } from 'react';
import useStore from '../../store/useStore';
import './ScrollProgress.css';

export default function ScrollProgress() {
  const barRef = useRef(null);
  const selectedRole = useStore((s) => s.selectedRole);

  useEffect(() => {
    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      if (!barRef.current) return;
      const scrollTop = Math.max(0, window.scrollY);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progressRatio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
      barRef.current.style.transform = `scaleX(${progressRatio})`;
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    updateProgress();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  return (
    <div className="scroll-progress" aria-hidden="true">
      <div
        ref={barRef}
        className={`scroll-progress-bar ${selectedRole || ''}`}
      />
    </div>
  );
}
