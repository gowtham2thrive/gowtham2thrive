import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import ParticleField from '../3d/ParticleField';
import {
  HeroStudent,
  ProjectsStudent,
  ExperienceStudent,
  EventsStudent,
  EducationStudent,
  ContactStudent,
} from '../sections/student';
import Navbar from '../layout/Navbar';
import ScrollProgress from '../layout/ScrollProgress';
import useStore from '../../store/useStore';
import usePortfolioCanvas from '../../hooks/usePortfolioCanvas';
import { isWebGlAvailable } from '../../hooks/useDeviceDetect';
import CanvasErrorBoundary from '../common/CanvasErrorBoundary';
import './Portfolio.css';

export default function StudentPortfolio() {
  const isSwitchingPath = useStore((s) => s.isSwitchingPath);
  const { dpr, isEntering, isTabHidden, handleCanvasCreated } = usePortfolioCanvas();

  return (
    <div
      className={`portfolio student-portfolio ${isEntering ? 'entrance-hyperspace' : ''} ${isSwitchingPath ? 'switching-out' : ''}`}
    >
      {/* Background 3D canvas */}
      {isWebGlAvailable() && (
        <div className="portfolio-canvas">
          <CanvasErrorBoundary>
            <Canvas
              camera={{ position: [0, 0, 15], fov: 60 }}
              dpr={dpr}
              frameloop={isTabHidden ? 'never' : 'demand'}
              flat
              style={{ width: '100%', height: '100%', display: 'block' }}
              gl={{
                antialias: false,
                alpha: true,
                powerPreference: 'low-power',
                stencil: false,
                depth: false,
              }}
              onCreated={handleCanvasCreated}
            >
              <Suspense fallback={null}>
                <ParticleField />
              </Suspense>
            </Canvas>
          </CanvasErrorBoundary>
        </div>
      )}

      <ScrollProgress />
      <Navbar />

      <main className="portfolio-main">
        <HeroStudent />
        <ProjectsStudent />
        <ExperienceStudent />
        <EventsStudent />
        <EducationStudent />
        <ContactStudent />
      </main>

      {/* Outcoming Switch Path Transition Overlay */}
      {isSwitchingPath && <div className="switch-exit-overlay student" />}
    </div>
  );
}
