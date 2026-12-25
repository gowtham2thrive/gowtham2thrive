import {
  BloodDropIcon,
  PhotoIcon,
} from '../../../common/Icons';

export default function VolunteeringCard({ item, index, onOpenCertificates }) {
  const hasCertificates = Array.isArray(item.certificates) && item.certificates.length > 0;
  const hasStats = Array.isArray(item.donorStats) && item.donorStats.length > 0;

  return (
    <div
      className="volunteering-card portfolio-card"
      style={{ animationDelay: `${index * 0.1}s` }}
    >
      <div className="volunteering-top">
        <div className="volunteering-top-main">
          <div
            className="volunteering-icon-wrap"
            style={{ borderColor: `${item.badgeColor}50` }}
          >
            <img
              src={item.logo}
              alt={`${item.organization} Logo`}
              className="volunteering-logo-img"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="volunteering-meta">
            <span className="volunteering-role" style={{ color: item.badgeColor }}>
              {item.role}
            </span>
            <span className="volunteering-period">{item.period}</span>
          </div>
        </div>

        {/* Certificate photo trigger when available */}
        {hasCertificates && (
          <button
            type="button"
            className="volunteering-photo-top-btn"
            onClick={() =>
              onOpenCertificates(
                item.certificates,
                item.certificatesLabel || `${item.organization} certificates`
              )
            }
            aria-label={`View ${item.certificatesLabel || `${item.organization} certificates`} (${item.certificates.length})`}
            data-tooltip={`View Certificate Photos (${item.certificates.length})`}
          >
            <PhotoIcon size={18} />
          </button>
        )}
      </div>

      <h3 className="volunteering-org">{item.organization}</h3>
      <span
        className="volunteering-cause"
        style={{
          borderColor: `${item.badgeColor}35`,
          color: item.badgeColor,
          background: `${item.badgeColor}10`,
        }}
      >
        {item.cause}
      </span>

      <p className="volunteering-desc">{item.description}</p>

      {/* Data-driven highlight stats */}
      {hasStats && (
        <div className="volunteering-donor-block">
          <div className="donor-stats-strip">
            {item.donorStats.map((stat) => {
              const capsuleClass =
                stat.variant === 'primary'
                  ? 'donor-stat-capsule donor-stat-primary'
                  : stat.variant === 'group'
                    ? 'donor-stat-capsule donor-group-capsule'
                    : 'donor-stat-capsule';

              return (
                <div key={`${stat.label}-${stat.value}`} className={capsuleClass}>
                  {stat.icon === 'drop' && (
                    <BloodDropIcon size={13} className="donor-drop-icon" />
                  )}
                  {stat.icon === 'dot' && <span className="donor-stat-dot" />}
                  {stat.labelFirst ? (
                    <>
                      <span className="donor-stat-label">{stat.label}</span>
                      <span className="donor-stat-val donor-bg-text">{stat.value}</span>
                    </>
                  ) : (
                    <>
                      <span className="donor-stat-val">{stat.value}</span>
                      <span className="donor-stat-label">{stat.label}</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
