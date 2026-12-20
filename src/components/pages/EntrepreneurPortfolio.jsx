import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import ParticleField from '../3d/ParticleField';
import AsteroidObject from '../3d/AsteroidObject';
import EntrepreneurPlaceholder from '../sections/entrepreneur/EntrepreneurPlaceholder';
import Navbar from '../layout/Navbar';
import useStore from '../../store/useStore';
import usePortfolioCanvas from '../../hooks/usePortfolioCanvas';
import { isWebGlAvailable } from '../../hooks/useDeviceDetect';
import CanvasErrorBoundary from '../common/CanvasErrorBoundary';
import './Portfolio.css';

export default function EntrepreneurPortfolio() {
  const isSwitchingPath = useStore((s) => s.isSwitchingPath);
  const { deviceTier, dpr, isEntering, isTabHidden, handleCanvasCreated } = usePortfolioCanvas();

  return (
    <div
      className={`portfolio entrepreneur-portfolio ${isEntering ? 'entrance-hyperspace' : ''} ${isSwitchingPath ? 'switching-out' : ''}`}
    >
      {/* Background 3D canvas */}
      {isWebGlAvailable() && (
        <div className="portfolio-canvas">
          <CanvasErrorBoundary>
            <Canvas
              camera={{ position: [0, 0, 7.2], fov: 50 }}
              dpr={dpr}
              frameloop={isTabHidden ? 'never' : 'always'}
              flat={deviceTier === 'low'}
              style={{ width: '100%', height: '100%', display: 'block' }}
              gl={{
                antialias: deviceTier !== 'low',
                alpha: true,
                powerPreference: 'high-performance',
                stencil: false,
                depth: true,
              }}
              onCreated={handleCanvasCreated}
            >
              <Suspense fallback={null}>
                <ParticleField />
                <AsteroidObject deviceTier={deviceTier} seed={5678} position={[0, 0.75, 0]} />
              </Suspense>
            </Canvas>
          </CanvasErrorBoundary>
        </div>
      )}

      <Navbar />

      <main className="portfolio-main">
        <EntrepreneurPlaceholder />
      </main>

      {/* Outcoming Switch Path Transition Overlay */}
      {isSwitchingPath && <div className="switch-exit-overlay entrepreneur" />}
    </div>
  );
}
