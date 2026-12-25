import {
  ExternalLinkIcon,
  GithubIcon,
  YoutubeIcon,
} from '../../../common/Icons';

export default function ProjectCard({ project, index }) {
  const links = [
    project.liveUrl && {
      key: 'live',
      href: project.liveUrl,
      label: 'Live Demo',
      icon: <ExternalLinkIcon size={13} />,
      className: 'project-btn-live',
    },
    project.link && {
      key: 'repo',
      href: project.link,
      label: 'GitHub',
      icon: <GithubIcon size={14} />,
      className: 'project-btn-repo',
    },
    project.videoUrl && {
      key: 'video',
      href: project.videoUrl,
      label: 'Demo',
      icon: <YoutubeIcon size={15} />,
      className: 'project-btn-video',
      ariaLabel: `Demo video for ${project.title} (opens in new tab)`,
    },
  ].filter(Boolean);

  return (
    <div
      className={`project-card portfolio-card ${project.featured ? 'featured' : ''}`}
      style={{ animationDelay: `${index * 0.08}s` }}
    >
      {/* Project preview header */}
      <div className="project-preview" style={{ background: project.gradient }}>
        {/* Mock Window Top Bar */}
        <div className="project-preview-bar">
          <div className="window-dots">
            <span className="dot dot-red" />
            <span className="dot dot-yellow" />
            <span className="dot dot-green" />
          </div>
          <span
            className="project-preview-badge"
            style={{
              borderColor: `${project.accentColor}40`,
              color: project.accentColor,
            }}
          >
            {project.badgeIcon}
            <span>{project.badge}</span>
          </span>
        </div>

        {/* Banner Graphic Frame */}
        {project.banner && (
          <div className="project-banner-wrap">
            <img
              src={project.banner}
              alt={`${project.title} official banner`}
              className="project-banner-img"
              loading="lazy"
              decoding="async"
            />
          </div>
        )}
      </div>

      {/* Project info */}
      <div className="project-info">
        <h3 className="project-title">{project.title}</h3>
        <p className="project-description">{project.description}</p>
        <div className="project-tags">
          {project.tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </div>
        {links.length > 0 && (
          <div className={`project-links ${links.length > 1 ? 'project-links--multi' : ''}`}>
            {links.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className={`project-btn ${item.className}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.ariaLabel || `${item.label} for ${project.title} (opens in new tab)`}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
