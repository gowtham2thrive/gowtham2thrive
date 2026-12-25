import { useState, useEffect, useRef } from 'react';
import useStore from '../../store/useStore';
import './Navbar.css';

export default function Navbar() {
  const selectedRole = useStore((s) => s.selectedRole);
  const switchPath = useStore((s) => s.switchPath);
  const isSwitchingPath = useStore((s) => s.isSwitchingPath);

  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const hiddenRef = useRef(false);

  // Navbar show/hide on scroll with jitter hysteresis and rAF cleanup
  useEffect(() => {
    let rafId = null;

    const onScroll = () => {
      rafId = null;
      const currentScrollY = Math.max(0, window.scrollY);
      const delta = currentScrollY - lastScrollY.current;

      if (currentScrollY <= 100) {
        if (hiddenRef.current) {
          hiddenRef.current = false;
          setHidden(false);
        }
        lastScrollY.current = currentScrollY;
        return;
      }

      if (Math.abs(delta) < 4) return;

      const isDown = delta > 0;
      if (hiddenRef.current !== isDown) {
        hiddenRef.current = isDown;
        setHidden(isDown);
      }
      lastScrollY.current = currentScrollY;
    };

    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(onScroll);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleSwitchPath = () => {
    if (isSwitchingPath) return;
    switchPath();
  };

  return (
    <nav className={`navbar ${hidden ? 'hidden' : ''}`} aria-label="Role switcher">
      <div className="navbar-inner">
        <div className="navbar-actions">
          <button
            type="button"
            className={`navbar-switch-btn ${isSwitchingPath ? 'switching' : ''}`}
            onClick={handleSwitchPath}
            disabled={isSwitchingPath}
            data-tooltip="Switch Role"
            data-tooltip-placement="bottom"
          >
            <svg
              className={`switch-icon ${isSwitchingPath ? 'spinning' : ''}`}
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M7 16V4M7 4L3 8M7 4L11 8" />
              <path d="M17 8v12M17 20l4-4M17 20l-4-4" />
            </svg>
            <span className={`switch-indicator ${selectedRole} ${isSwitchingPath ? 'active' : ''}`} />
            <span className="switch-text">{isSwitchingPath ? 'Switching...' : 'Switch Role'}</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
