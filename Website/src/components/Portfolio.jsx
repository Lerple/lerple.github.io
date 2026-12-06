import { siteContent } from '../content/siteContent'
import { TerminalHeading } from './TerminalHeading'
import { previewCardCount, useExpandableSection } from './useExpandableSection'

function ProjectTitle({ project }) {
  return (
    <h3 className={`portfolio-card-title${project.titleLines ? ' portfolio-card-title--fixed-lines' : ''}`}>
      {project.titleLines
        ? project.titleLines.map((line) => <span key={line}>{line}{' '}</span>)
        : project.title}
    </h3>
  )
}

function ProjectCard({ project, index, isExtra = false, cardRef }) {
  return (
    <article
      className={`portfolio-card${isExtra ? ' portfolio-card-extra' : ''}`}
      style={{ animationDelay: `${index * 120}ms` }}
      ref={cardRef}
    >
      <div className="portfolio-card-heading-column">
        <div className="portfolio-card-heading">
          <ProjectTitle project={project} />
        </div>
      </div>

      <div className="portfolio-card-details">
        <p className="portfolio-card-description">{project.description}</p>
        {project.bulletPoints?.length > 0 && (
          <ul className="portfolio-bullet-list">
            {project.bulletPoints.map((point) => (
              <li key={point} className="portfolio-bullet-item">{point}</li>
            ))}
          </ul>
        )}
        {project.media.length > 0 && (
          <div className="portfolio-card-media">
            {project.media.map((item, index) => (
              <div key={`portfolio-media-${project.number}-${index}-${item.label || item.type || 'empty'}`} className="portfolio-media-slot">
                <span className="portfolio-media-type">{item.type}</span>
                <span className="portfolio-media-label">{item.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  )
}

export default function Portfolio({ hackerMode }) {
  const { portfolio } = siteContent
  const { isExpanded, toggle, lastPreviewRef, firstExtraRef } = useExpandableSection()
  const previewProjects = portfolio.projects.slice(0, previewCardCount)
  const extraProjects = portfolio.projects.slice(previewCardCount)

  return (
    <section className="portfolio-section">
      <div className="portfolio-shell">
        <div className="portfolio-copy">
          <TerminalHeading className="portfolio-title" text={portfolio.title} glitchEnabled={hackerMode} />
        </div>

        <div className="portfolio-grid">
          {previewProjects.map((project, index) => (
            <ProjectCard
              key={project.title}
              project={project}
              index={index}
              cardRef={index === previewProjects.length - 1 ? lastPreviewRef : undefined}
            />
          ))}

          <div className={`portfolio-expandable${isExpanded ? ' is-open' : ''}`}>
            <div className="portfolio-expandable-inner">
              {extraProjects.map((project, index) => (
                <ProjectCard
                  key={project.title}
                  project={project}
                  index={index + previewCardCount}
                  isExtra
                  cardRef={index === 0 ? firstExtraRef : undefined}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="portfolio-actions">
          <button
            type="button"
            className="portfolio-button"
            onClick={toggle}
            aria-expanded={isExpanded}
          >
            {isExpanded ? 'Show Fewer Projects' : 'View All Projects'}
          </button>
        </div>
      </div>
    </section>
  )
}
