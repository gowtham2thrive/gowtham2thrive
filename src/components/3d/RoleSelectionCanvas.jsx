import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, lazy, useEffect, useState, useRef } from 'react';
import PortalGateway from './PortalGateway';
import ParticleField from './ParticleField';
import PlanetHorizon from './PlanetHorizon';
import useStore from '../../store/useStore';
import { getTierDpr } from '../../hooks/useDeviceDetect';
import CanvasErrorBoundary from '../common/CanvasErrorBoundary';

const PostProcessingEffects = lazy(() => import('./PostProcessing'));

const TIER_RANK = { low: 0, medium: 1, high: 2 };

// Real-Time FPS Watchdog: steps down quality swiftly when struggling without oscillating past hardware ceiling
function FpsAdaptiveController({ isTabHidden }) {
  const setDeviceTier = useStore((s) => s.setDeviceTier);
  const deviceTier = useStore((s) => s.deviceTier);
  const initialDeviceTier = useStore((s) => s.initialDeviceTier);
  const isTransitioning = useStore((s) => s.isTransitioning);
  const frameSumRef = useRef(0);
  const frameCountRef = useRef(0);
  const consecutiveLowFpsCount = useRef(0);
  const consecutiveHighFpsCount = useRef(0);
  const mountTimeRef = useRef(null);
  const resumeTimeRef = useRef(0);
  const lastTierChangeRef = useRef(0);

  // Reset accumulators when tab visibility or transition state resets
  useEffect(() => {
    frameSumRef.current = 0;
    frameCountRef.current = 0;
    consecutiveLowFpsCount.current = 0;
    consecutiveHighFpsCount.current = 0;
    if (!isTabHidden) {
      resumeTimeRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();
    }
  }, [isTabHidden, isTransitioning]);

  useFrame((_, delta) => {
    // Check live store state synchronously so click-frame transitions never race with React commit
    if (isTransitioning || useStore.getState().isTransitioning || isTabHidden) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (mountTimeRef.current === null) {
      mountTimeRef.current = now;
    }
    // Brief warmup for shader compilation, initial arrival settle, or tab resume
    if (now - mountTimeRef.current < 1500 || now - resumeTimeRef.current < 1000) return;

    // Ignore frames caused by tab switching or background stalls (> 150ms)
    if (delta > 0.15) return;

    // Cooldown after a tier switch so WebGL settles cleanly
    if (now - lastTierChangeRef.current < 5000) return;

    frameSumRef.current += delta;
    frameCountRef.current += 1;

    if (frameCountRef.current >= 30) {
      const avgFps = frameCountRef.current / frameSumRef.current;
      frameSumRef.current = 0;
      frameCountRef.current = 0;

      if (avgFps < 32) {
        consecutiveLowFpsCount.current++;
        consecutiveHighFpsCount.current = 0;
        if (consecutiveLowFpsCount.current >= 2) {
          if (deviceTier === 'high') {
            setDeviceTier('medium');
          } else if (deviceTier === 'medium') {
            setDeviceTier('low');
          }
          consecutiveLowFpsCount.current = 0;
          lastTierChangeRef.current = now;
        }
      } else if (avgFps > 55 && TIER_RANK[deviceTier] < TIER_RANK[initialDeviceTier]) {
        consecutiveLowFpsCount.current = 0;
        consecutiveHighFpsCount.current++;
        if (consecutiveHighFpsCount.current >= 5) {
          if (deviceTier === 'low') {
            setDeviceTier('medium');
          } else if (deviceTier === 'medium') {
            setDeviceTier('high');
          }
          consecutiveHighFpsCount.current = 0;
          lastTierChangeRef.current = now;
        }
      } else {
        consecutiveLowFpsCount.current = 0;
        consecutiveHighFpsCount.current = 0;
      }
    }
  });

  return null;
}

export default function RoleSelectionCanvas({ onWebGlError, portalTriggerRef }) {
  const deviceTier = useStore((s) => s.deviceTier);
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  );
  const canvasElRef = useRef(null);
  const contextHandlersRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (canvasElRef.current && contextHandlersRef.current) {
        const { onLost } = contextHandlersRef.current;
        canvasElRef.current.removeEventListener('webglcontextlost', onLost, false);
      }
    };
  }, []);

  const dpr = getTierDpr(deviceTier);

  return (
    <div className="role-selection-canvas">
      <CanvasErrorBoundary onError={onWebGlError}>
        <Canvas
          camera={{ position: [0, 0, 8], fov: 60 }}
          dpr={dpr}
          frameloop={isTabHidden ? 'never' : 'always'}
          flat={deviceTier === 'low'}
          style={{ width: '100%', height: '100%', display: 'block' }}
          gl={{
            antialias: false,
            alpha: true,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true,
          }}
          onCreated={({ gl }) => {
            const canvasEl = gl.domElement;
            if (canvasElRef.current && contextHandlersRef.current) {
              const { onLost: prevLost } = contextHandlersRef.current;
              canvasElRef.current.removeEventListener('webglcontextlost', prevLost, false);
            }
            canvasElRef.current = canvasEl;
            const onLost = (e) => {
              e.preventDefault();
              if (isMountedRef.current) {
                onWebGlError();
              }
            };
            contextHandlersRef.current = { onLost };
            canvasEl.addEventListener('webglcontextlost', onLost, false);
          }}
        >
          <FpsAdaptiveController isTabHidden={isTabHidden} />
          <Suspense fallback={null}>
            <ParticleField />
            <PlanetHorizon />
            <PortalGateway portalTriggerRef={portalTriggerRef} />
          </Suspense>
          {deviceTier !== 'low' && (
            <CanvasErrorBoundary>
              <Suspense fallback={null}>
                <PostProcessingEffects />
              </Suspense>
            </CanvasErrorBoundary>
          )}
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
