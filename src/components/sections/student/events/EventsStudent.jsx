import { useState, useRef, useCallback } from 'react';
import useScrollReveal from '../../../../hooks/useScrollReveal';
import {
  organizedEvents,
  volunteeringList,
} from './eventsData';
import EventShowcaseCard from './EventShowcaseCard';
import VolunteeringCard from './VolunteeringCard';
import ImageLightboxModal from './ImageLightboxModal';
import './EventsStudent.css';

export default function EventsStudent() {
  const sectionRef = useRef(null);
  useScrollReveal(sectionRef);

  const [lightboxState, setLightboxState] = useState({
    images: [],
    activeIndex: null,
    label: '',
    variant: 'gallery',
  });

  const openLightbox = useCallback((images, label, variant = 'gallery', startIndex = 0) => {
    if (!images || images.length === 0) return;
    setLightboxState({
      images,
      activeIndex: Math.max(0, Math.min(startIndex, images.length - 1)),
      label,
      variant,
    });
  }, []);

  const handleOpenEventGallery = useCallback(
    (event) => {
      openLightbox(event.photos, event.galleryLabel || `${event.title} photos`, 'gallery', 0);
    },
    [openLightbox]
  );

  const handleOpenCertificates = useCallback(
    (certificates, label) => {
      openLightbox(certificates, label || 'Certificates', 'certificate', 0);
    },
    [openLightbox]
  );

  const handleCloseLightbox = useCallback(() => {
    setLightboxState((prev) => ({ ...prev, activeIndex: null }));
  }, []);

  const handlePrevImage = useCallback(() => {
    setLightboxState((prev) => {
      if (prev.activeIndex === null || prev.images.length <= 1) return prev;
      return {
        ...prev,
        activeIndex: prev.activeIndex === 0 ? prev.images.length - 1 : prev.activeIndex - 1,
      };
    });
  }, []);

  const handleNextImage = useCallback(() => {
    setLightboxState((prev) => {
      if (prev.activeIndex === null || prev.images.length <= 1) return prev;
      return {
        ...prev,
        activeIndex: prev.activeIndex === prev.images.length - 1 ? 0 : prev.activeIndex + 1,
      };
    });
  }, []);

  return (
    <section className="portfolio-section events-section" id="events" ref={sectionRef}>
      <div className="portfolio-section-inner">
        {/* Section Heading */}
        <div className="scroll-reveal">
          <span className="section-label">Leadership & Community</span>
          <h2 className="section-heading">Organized Events</h2>
        </div>

        {/* Organized Events Showcase Grid */}
        <div className="events-showcase scroll-reveal">
          {organizedEvents.map((event) => (
            <EventShowcaseCard
              key={event.id}
              event={event}
              onOpenGallery={handleOpenEventGallery}
            />
          ))}
        </div>

        {/* Dedicated Volunteering & Community Service Section */}
        <div className="volunteering-container scroll-reveal">
          <div className="volunteering-header">
            <span className="section-label">Service & Impact</span>
            <h2 className="section-heading">Volunteering & Community Service</h2>
          </div>

          <div className="volunteering-grid">
            {volunteeringList.map((item, i) => (
              <VolunteeringCard
                key={item.organization}
                item={item}
                index={i}
                onOpenCertificates={handleOpenCertificates}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Pure Image Lightbox Modal */}
      <ImageLightboxModal
        images={lightboxState.images}
        activeIndex={lightboxState.activeIndex}
        label={lightboxState.label}
        variant={lightboxState.variant}
        onClose={handleCloseLightbox}
        onPrev={handlePrevImage}
        onNext={handleNextImage}
      />
    </section>
  );
}
