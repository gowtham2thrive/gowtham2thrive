import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './CosmicTooltip.css';

const HOVER_SHOW_DELAY_MS = 140;
const EDGE_MARGIN_PX = 12;
const GAP_PX = 10;

function isTouchOnlyDevice() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  // Treat device as touch-only only when primary pointer is coarse and no fine hover pointer exists
  return (
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(any-hover: hover)').matches
  );
}

export default function CosmicTooltip() {
  const [tip, setTip] = useState(null); // { text, target, placementHint }
  const tipElRef = useRef(null);
  const showTimerRef = useRef(null);
  const activeTargetRef = useRef(null);
  const isOpenRef = useRef(false);

  const clearTimer = () => {
    if (showTimerRef.current !== null) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (typeof document === 'undefined') return;

    const hide = () => {
      clearTimer();
      activeTargetRef.current = null;
      isOpenRef.current = false;
      setTip(null);
    };

    const showForTarget = (target, delayMs) => {
      const text = target?.getAttribute('data-tooltip')?.trim();
      if (!text || target.disabled || target.getAttribute('aria-disabled') === 'true') {
        hide();
        return;
      }

      clearTimer();
      activeTargetRef.current = target;
      const placementHint = target.getAttribute('data-tooltip-placement') || 'auto';

      if (delayMs <= 0) {
        isOpenRef.current = true;
        setTip({ text, target, placementHint });
      } else {
        showTimerRef.current = setTimeout(() => {
          showTimerRef.current = null;
          if (activeTargetRef.current === target && target.isConnected) {
            isOpenRef.current = true;
            setTip({ text, target, placementHint });
          }
        }, delayMs);
      }
    };

    const handleMouseOver = (e) => {
      if (isTouchOnlyDevice()) return;
      const target = e.target?.closest?.('[data-tooltip]');
      if (!target) return;
      if (activeTargetRef.current === target) return;
      const delay = isOpenRef.current ? 40 : HOVER_SHOW_DELAY_MS;
      showForTarget(target, delay);
    };

    const handleMouseOut = (e) => {
      if (!activeTargetRef.current) return;
      const related = e.relatedTarget?.closest?.('[data-tooltip]');
      if (related === activeTargetRef.current) return;
      if (!related) {
        hide();
      }
    };

    const handleFocusIn = (e) => {
      const target = e.target?.closest?.('[data-tooltip]');
      if (!target) return;
      try {
        if (!target.matches(':focus-visible')) return;
      } catch {
        return;
      }
      showForTarget(target, 0);
    };

    const handleFocusOut = (e) => {
      if (activeTargetRef.current && e.target?.closest?.('[data-tooltip]') === activeTargetRef.current) {
        hide();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        hide();
      }
    };

    document.addEventListener('mouseover', handleMouseOver, true);
    document.addEventListener('mouseout', handleMouseOut, true);
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('click', hide, true);
    document.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', hide, { passive: true, capture: true });
    window.addEventListener('resize', hide, { passive: true });
    window.addEventListener('blur', hide);

    return () => {
      clearTimer();
      document.removeEventListener('mouseover', handleMouseOver, true);
      document.removeEventListener('mouseout', handleMouseOut, true);
      document.removeEventListener('focusin', handleFocusIn, true);
      document.removeEventListener('focusout', handleFocusOut, true);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('click', hide, true);
      document.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);

  useLayoutEffect(() => {
    const el = tipElRef.current;
    if (!tip || !tip.target || !tip.target.isConnected || !el) return;

    const triggerRect = tip.target.getBoundingClientRect();
    const tipRect = el.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;

    let placement = tip.placementHint === 'bottom' ? 'bottom' : 'top';
    const fitsAbove = triggerRect.top - tipRect.height - GAP_PX >= EDGE_MARGIN_PX;
    const fitsBelow = triggerRect.bottom + tipRect.height + GAP_PX <= vh - EDGE_MARGIN_PX;

    if (placement === 'top' && !fitsAbove && fitsBelow) {
      placement = 'bottom';
    } else if (placement === 'bottom' && !fitsBelow && fitsAbove) {
      placement = 'top';
    }

    const top =
      placement === 'top'
        ? Math.max(EDGE_MARGIN_PX, triggerRect.top - tipRect.height - GAP_PX)
        : Math.min(vh - tipRect.height - EDGE_MARGIN_PX, triggerRect.bottom + GAP_PX);

    const triggerCenterX = triggerRect.left + triggerRect.width / 2;
    const rawLeft = triggerCenterX - tipRect.width / 2;
    const maxLeft = Math.max(EDGE_MARGIN_PX, vw - tipRect.width - EDGE_MARGIN_PX);
    const left = Math.min(maxLeft, Math.max(EDGE_MARGIN_PX, rawLeft));
    const arrowX = Math.max(14, Math.min(tipRect.width - 14, triggerCenterX - left));

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    el.style.setProperty('--arrow-x', `${arrowX}px`);
    el.classList.remove('cosmic-tooltip--top', 'cosmic-tooltip--bottom');
    el.classList.add(`cosmic-tooltip--${placement}`, 'cosmic-tooltip--visible');
  }, [tip]);

  if (!tip || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={tipElRef}
      role="tooltip"
      className="cosmic-tooltip"
    >
      <span className="cosmic-tooltip-text">
        <span className="cosmic-tooltip-dot" aria-hidden="true" />
        <span>{tip.text}</span>
      </span>
      <span className="cosmic-tooltip-arrow" aria-hidden="true" />
    </div>,
    document.body
  );
}
