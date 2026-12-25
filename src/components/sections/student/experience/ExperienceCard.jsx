import { CalendarIcon } from '../../../common/Icons';

export default function ExperienceCard({ exp, index }) {
  return (
    <div
      className="experience-card portfolio-card"
      style={{ animationDelay: `${index * 0.12}s` }}
    >
      {/* Top Header: Identity + Badges */}
      <div className="exp-card-header">
        <div className="exp-header-top">
          <div className="exp-logo-box">
            {exp.logo ? (
              <img
                src={exp.logo}
                alt={`${exp.company} Logo`}
                className="exp-logo-img"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="exp-logo-fallback">
                <span>{exp.company[0]}</span>
              </div>
            )}
          </div>

          <div className="exp-heading-info">
            <h3 className="exp-role-title">{exp.role}</h3>
            <div className="exp-company-sub">
              <span className="exp-company-name">{exp.company}</span>
            </div>
          </div>
        </div>

        {/* Badges Meta */}
        <div className="exp-meta-row">
          {exp.awardBadge && (
            <span className="exp-award-pill">
              {exp.awardBadge}
            </span>
          )}
          <span className="exp-period-pill">
            <CalendarIcon size={12} />
            {exp.period}
          </span>
        </div>

        {/* Clickable Credly Badge (Top Right) */}
        {exp.credentialBadge?.image && (
          <a
            href={exp.credentialBadge.url}
            target="_blank"
            rel="noopener noreferrer"
            className="exp-credly-badge-link"
            aria-label={`Verify ${exp.role} credential on Credly (opens in new tab)`}
            data-tooltip="Verify on Credly"
          >
            <img
              src={exp.credentialBadge.image}
              alt={`${exp.role} Credly Badge`}
              className="exp-credly-badge-img"
              loading="lazy"
              decoding="async"
            />
          </a>
        )}
      </div>

      {/* Summary narrative */}
      <p className="exp-summary">{exp.summary}</p>

      {/* Impact Bullets */}
      {exp.highlights && exp.highlights.length > 0 && (
        <ul className="exp-highlights-list">
          {exp.highlights.map((bullet) => (
            <li key={bullet} className="exp-highlight-item">
              <span className="exp-bullet-marker">▹</span>
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Skills Tags */}
      <div className="exp-tags-row">
        {exp.tags.map((tag) => (
          <span key={tag} className="exp-tag">
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
