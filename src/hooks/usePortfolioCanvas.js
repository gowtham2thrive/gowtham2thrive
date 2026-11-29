import { useState, useEffect, useRef, useCallback } from 'react';
import useStore from '../store/useStore';

export default function usePortfolioCanvas() {
  const deviceTier = useStore((s) => s.deviceTier);
  const [isEntering, setIsEntering] = useState(true);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const canvasElRef = useRef(null);
  const contextLostHandlerRef = useRef(null);

  const dpr = deviceTier === 'low' ? 1 : deviceTier === 'medium' ? [1, 1.5] : [1, 2];

  useEffect(() => {
    const timer = setTimeout(() => setIsEntering(false), 700);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    return () => {
      if (canvasElRef.current && contextLostHandlerRef.current) {
        canvasElRef.current.removeEventListener(
          'webglcontextlost',
          contextLostHandlerRef.current,
          false
        );
      }
    };
  }, []);

  const handleCanvasCreated = useCallback(({ gl }) => {
    const onLost = (e) => e.preventDefault();
    const canvasEl = gl.domElement;
    canvasElRef.current = canvasEl;
    contextLostHandlerRef.current = onLost;
    canvasEl.addEventListener('webglcontextlost', onLost, false);
  }, []);

  return { deviceTier, dpr, isEntering, isTabHidden, handleCanvasCreated };
}
