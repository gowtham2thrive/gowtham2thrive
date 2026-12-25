import { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  CloseIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../../../common/Icons';

export default function ImageLightboxModal({
  images,
  activeIndex,
  label = 'Image preview',
  variant = 'gallery',
  onClose,
  onPrev,
  onNext,
}) {
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);
  const touchStartRef = useRef(null);

  const safeImages = useMemo(
    () => (Array.isArray(images) ? images : []),
    [images]
  );
  const isOpen =
    activeIndex !== null &&
    activeIndex >= 0 &&
    activeIndex < safeImages.length;
  const hasMultiple = safeImages.length > 1;

  // Lock html and body scroll, focus close button, and restore focus on close
  useEffect(() => {
    if (!isOpen) return;
    const prevFocused = document.activeElement;
    closeBtnRef.current?.focus();

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      if (
        prevFocused &&
        prevFocused.isConnected &&
        typeof prevFocused.focus === 'function'
      ) {
        prevFocused.focus();
      }
    };
  }, [isOpen]);

  // Keyboard navigation + Tab focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (hasMultiple && e.key === 'ArrowLeft') {
        onPrev();
        return;
      }
      if (hasMultiple && e.key === 'ArrowRight') {
        onNext();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll('button:not([disabled])')
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, hasMultiple, onClose, onPrev, onNext]);

  // Preload adjacent gallery/certificate images while modal is open
  useEffect(() => {
    if (!isOpen || !hasMultiple) return;
    const prevIndex = activeIndex === 0 ? safeImages.length - 1 : activeIndex - 1;
    const nextIndex = activeIndex === safeImages.length - 1 ? 0 : activeIndex + 1;

    const preloaded = [];
    for (const idx of new Set([prevIndex, nextIndex])) {
      const src = safeImages[idx]?.image;
      if (src) {
        const img = new Image();
        img.src = src;
        preloaded.push(img);
      }
    }
    return () => {
      for (const img of preloaded) {
        img.src = '';
      }
    };
  }, [isOpen, hasMultiple, activeIndex, safeImages]);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentItem = safeImages[activeIndex];
  if (!currentItem) return null;

  const handleTouchStart = (e) => {
    if (!hasMultiple || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleTouchEnd = (e) => {
    if (!hasMultiple || !touchStartRef.current || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) onNext();
      else onPrev();
    }
  };

  return createPortal(
    <div
      ref={dialogRef}
      className={`pure-lightbox-backdrop pure-lightbox-backdrop--${variant}`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      {/* Close Button */}
      <button
        ref={closeBtnRef}
        type="button"
        className="pure-lightbox-close"
        onClick={onClose}
        aria-label={`Close ${label}`}
      >
        <CloseIcon size={24} />
      </button>

      {/* Main Centered Image & Navigation */}
      <div
        className="pure-lightbox-content"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          key={currentItem.id}
          src={currentItem.image}
          alt={currentItem.alt || `${label} ${activeIndex + 1}`}
          className="pure-lightbox-img"
          decoding="async"
        />
        {hasMultiple && (
          <div className="pure-lightbox-bottom-bar">
            <button
              type="button"
              className="pure-lightbox-arrow pure-lightbox-arrow-left"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              aria-label="Previous image"
              data-tooltip="Previous Image"
            >
              <ChevronLeftIcon size={24} />
            </button>
            <div className="pure-lightbox-counter" aria-live="polite">
              {activeIndex + 1} / {safeImages.length}
            </div>
            <button
              type="button"
              className="pure-lightbox-arrow pure-lightbox-arrow-right"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              aria-label="Next image"
              data-tooltip="Next Image"
            >
              <ChevronRightIcon size={24} />
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
