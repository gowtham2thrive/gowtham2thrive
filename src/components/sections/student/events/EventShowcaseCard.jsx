import {
  GithubIcon,
  YoutubeIcon,
  ExternalLinkIcon,
  PhotoIcon,
  FolderIcon,
} from '../../../common/Icons';

const ACTION_ICONS = {
  external: <ExternalLinkIcon size={13} />,
  github: <GithubIcon size={14} />,
  youtube: <YoutubeIcon size={15} />,
  folder: <FolderIcon size={14} />,
};

const ACTION_CLASSES = {
  primary: 'btn-primary-leadership',
  secondary: 'btn-secondary-leadership',
  ghost: 'btn-ghost-leadership',
};

export default function EventShowcaseCard({ event, onOpenGallery }) {
  const hasPhotos = Array.isArray(event.photos) && event.photos.length > 0;
  const metrics = Array.isArray(event.metrics) ? event.metrics : [];
  const metricsCols = Math.min(Math.max(metrics.length, 1), 4);

  return (
    <div className="leadership-card portfolio-card events-featured-card">
      {/* Banner Preview Header (matches ProjectCard style) */}
      <div className="event-preview" style={{ background: event.bannerGradient }}>
        <div className="event-preview-bar">
          <div className="event-window-dots" aria-hidden="true">
            <span className="event-dot event-dot-red" />
            <span className="event-dot event-dot-yellow" />
            <span className="event-dot event-dot-green" />
          </div>
          <span
            className="event-preview-badge"
            style={{
              borderColor: `${event.bannerAccent || '#00f0ff'}40`,
              color: event.bannerAccent || '#00f0ff',
            }}
          >
            {event.date}
          </span>
        </div>

        {event.banner && (
          <div className="event-banner-wrap">
            <img
              src={event.banner}
              alt={`${event.title} official banner`}
              className="event-banner-img"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="event-card-body">
        <div className="leadership-top-meta">
          <span className="leadership-badge">
            <span className="badge-pulse-dot" />
            {event.badge}
          </span>

          {hasPhotos && (
            <button
              type="button"
              className="event-photo-top-btn"
              onClick={() => onOpenGallery(event)}
              aria-label={`View ${event.title} photos (${event.photos.length})`}
              data-tooltip={`View Event Photos (${event.photos.length})`}
            >
              <PhotoIcon size={18} />
            </button>
          )}
        </div>

        <div className="leadership-title-row">
          <h3 className="leadership-title">{event.title}</h3>
          <span className="leadership-tagline">{event.tagline}</span>
        </div>

        <p className="leadership-summary">{event.summary}</p>

        {metrics.length > 0 && (
          <div
            className="leadership-metrics-grid"
            style={{ '--metrics-cols': metricsCols }}
          >
            {metrics.map((metric) => (
              <div key={metric.label} className="leadership-metric-item">
                <span className="metric-number">{metric.value}</span>
                <span className="metric-label">{metric.label}</span>
              </div>
            ))}
          </div>
        )}

        {event.actions && event.actions.length > 0 && (
          <div className="leadership-actions">
            {event.actions.map((action, idx) => {
              const btnClass = ACTION_CLASSES[action.variant] || 'btn-primary-leadership';
              const actionKey = `${action.type}-${action.label}-${idx}`;
              if (action.type === 'gallery') {
                if (!hasPhotos) return null;
                return (
                  <button
                    key={actionKey}
                    type="button"
                    className={btnClass}
                    onClick={() => onOpenGallery(event)}
                  >
                    <PhotoIcon size={14} />
                    <span>{action.label}</span>
                  </button>
                );
              }
              return (
                <a
                  key={actionKey}
                  href={action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={btnClass}
                  aria-label={`${action.label} for ${event.title} (opens in new tab)`}
                >
                  {ACTION_ICONS[action.icon]}
                  <span>{action.label}</span>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
