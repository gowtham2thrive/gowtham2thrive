import { Suspense, lazy, useEffect, useState, useRef, useCallback } from 'react';
import useStore from '../store/useStore';
import { isWebGlAvailable } from '../hooks/useDeviceDetect';
import signatureLogo from '../assets/signature-white-animated.svg';
import './RoleSelection.css';

const RoleSelectionCanvas = lazy(() => import('./3d/RoleSelectionCanvas'));

const prefetchRoleChunk = (role) => {
  if (role === 'student') {
    void import('./pages/StudentPortfolio');
  } else if (role === 'entrepreneur') {
    void import('./pages/EntrepreneurPortfolio');
  }
};

export default function RoleSelection() {
  const isTransitioning = useStore((s) => s.isTransitioning);
  const transitionRole = useStore((s) => s.transitionRole);
  const recentSwitchRole = useStore((s) => s.recentSwitchRole);
  const deviceTier = useStore((s) => s.deviceTier);
  const setSelectedRole = useStore((s) => s.setSelectedRole);
  const setTransitioning = useStore((s) => s.setTransitioning);
  const [hasWebGlError, setHasWebGlError] = useState(() => !isWebGlAvailable());
  const portalTriggerRef = useRef(null);

  // Lock html and body scrolling on home page so no browser scrollbar appears
  useEffect(() => {
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    // Dispatch resize so Three.js and R3F measure clean bounds without scrollbar gutter
    window.dispatchEvent(new Event('resize'));

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, []);

  // Recover cleanly if WebGL drops out mid-transition so the warp overlay never soft-locks the UI
  useEffect(() => {
    if (hasWebGlError && isTransitioning) {
      const targetRole = transitionRole;
      setTransitioning(false, null);
      if (targetRole) {
        setSelectedRole(targetRole);
      }
    }
  }, [hasWebGlError, isTransitioning, transitionRole, setSelectedRole, setTransitioning]);

  const handleWebGlError = useCallback(() => {
    setHasWebGlError(true);
  }, []);

  const handleAccessibleRoleSelect = useCallback(
    (role) => {
      if (isTransitioning) return;
      prefetchRoleChunk(role);
      if (portalTriggerRef.current) {
        portalTriggerRef.current(role);
      } else {
        setSelectedRole(role);
      }
    },
    [isTransitioning, setSelectedRole]
  );

  return (
    <div className={`role-selection ${isTransitioning ? 'transitioning' : 'entrance-fade'}`}>
      {/* 3D Canvas (lazy-loaded only when WebGL is available) */}
      {!hasWebGlError ? (
        <Suspense fallback={null}>
          <RoleSelectionCanvas
            onWebGlError={handleWebGlError}
            portalTriggerRef={portalTriggerRef}
          />
        </Suspense>
      ) : (
        /* Accessible High-Performance HTML/CSS Fallback for Devices Without WebGL */
        <div className="role-selection-fallback">
          <div className="fallback-header">
            <h1 className="fallback-title">Explore My Journey</h1>
            <p className="fallback-subtitle">Select a perspective to begin</p>
          </div>
          <div className="fallback-cards">
            <button
              type="button"
              className="fallback-card student-card"
              onMouseEnter={() => prefetchRoleChunk('student')}
              onClick={() => setSelectedRole('student')}
            >
              <span className="card-badge">Academic</span>
              <h2>STUDENT</h2>
              <p>Explore engineering projects, coursework, and technical skills</p>
              <span className="card-action">Enter Portal →</span>
            </button>
            <button
              type="button"
              className="fallback-card entrepreneur-card"
              onMouseEnter={() => prefetchRoleChunk('entrepreneur')}
              onClick={() => setSelectedRole('entrepreneur')}
            >
              <span className="card-badge">Leadership</span>
              <h2>ENTREPRENEUR</h2>
              <p>Discover startups, venture building, leadership, and vision</p>
              <span className="card-action">Enter Portal →</span>
            </button>
          </div>
        </div>
      )}

      {/* HTML Overlay for Header Branding + Keyboard-Accessible Portal Navigation */}
      <div className={`role-selection-overlay ${isTransitioning ? 'fade-out' : ''}`}>
        <header className="role-selection-header">
          <div
            className="role-selection-logo-wrap"
            data-tooltip="Gowtham Kondapalli | Portfolio"
            data-tooltip-placement="bottom"
          >
            <img
              src={signatureLogo}
              alt="Gowtham Kondapalli Signature"
              className="role-selection-logo"
            />
          </div>
        </header>

        {!hasWebGlError && (
          <nav
            className="role-selection-a11y-nav"
            aria-label="Select portfolio perspective"
          >
            <button
              type="button"
              className="role-a11y-btn role-a11y-btn--student"
              disabled={isTransitioning}
              onFocus={() => prefetchRoleChunk('student')}
              onClick={() => handleAccessibleRoleSelect('student')}
            >
              Enter Student Portfolio
            </button>
            <button
              type="button"
              className="role-a11y-btn role-a11y-btn--entrepreneur"
              disabled={isTransitioning}
              onFocus={() => prefetchRoleChunk('entrepreneur')}
              onClick={() => handleAccessibleRoleSelect('entrepreneur')}
            >
              Enter Entrepreneur Portfolio
            </button>
          </nav>
        )}
      </div>

      {/* Hyperspace arrival veil when returning from switch path */}
      {recentSwitchRole && (
        <div className={`switch-arrival-overlay ${recentSwitchRole}`} />
      )}

      {/* Warp chromatic burst overlay for transition */}
      {isTransitioning && (
        <div
          className={`warp-burst-overlay warp-${transitionRole || 'student'} ${
            deviceTier === 'low' ? 'warp-fast' : ''
          }`}
        />
      )}
    </div>
  );
}
