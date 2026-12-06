import { siteContent } from '../content/siteContent'
import { TerminalHeading } from './TerminalHeading'
import { previewCardCount, useExpandableSection } from './useExpandableSection'

function ExperienceCard({ item, index, isExtra = false, cardRef }) {
  const [location, dates] = item.period.split('|').map((part) => part.trim())

  return (
    <article
      className={`experience-card${isExtra ? ' experience-card-extra' : ''}`}
      style={{ animationDelay: `${index * 140}ms` }}
      ref={cardRef}
    >
      <div className="experience-meta">
        <div className="experience-period">
          <span className="experience-period-location">{location}</span>
          {dates && <span className="experience-period-dates">{dates}</span>}
        </div>
        <div className="experience-logo-slot">
          {item.logo ? (
            <img
              src={item.logo}
              alt={`${item.company} logo`}
              className="experience-logo-image"
              style={{
                ...item.logoStyle,
                '--logo-offset-x': `${item.logoOffsetX ?? 0}px`,
                '--logo-offset-y': `${item.logoOffsetY ?? 0}px`,
                '--logo-scale': item.logoScale ?? 1,
              }}
            />
          ) : (
            <span className="experience-logo-placeholder">{item.company} logo</span>
          )}
        </div>
      </div>
      <div className="experience-body">
        <p className="experience-company">{item.company}</p>
        <h3 className="experience-role">{item.role}</h3>
        <p className="experience-text">{item.description}</p>
        {item.bulletPoints?.length > 0 && (
          <ul className="experience-bullet-list">
            {item.bulletPoints.map((point) => (
              <li key={point} className="experience-bullet-item">{point}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}

export default function Experience({ hackerMode }) {
  const { experience } = siteContent
  const { isExpanded, toggle, lastPreviewRef, firstExtraRef } = useExpandableSection()
  const previewExperience = experience.items.slice(0, previewCardCount)
  const extraExperience = experience.items.slice(previewCardCount)

  return (
    <section className="experience-section">
      <div className="experience-shell">
        <div className="experience-copy">
          <TerminalHeading className="experience-title" text={experience.title} glitchEnabled={hackerMode} />
        </div>

        <div className="experience-timeline">
          {previewExperience.map((item, index) => (
            <ExperienceCard
              key={`${item.role}-${item.company}`}
              item={item}
              index={index}
              cardRef={index === previewExperience.length - 1 ? lastPreviewRef : undefined}
            />
          ))}

          <div className={`experience-expandable${isExpanded ? ' is-open' : ''}`}>
            <div className="experience-expandable-inner">
              {extraExperience.map((item, index) => (
                <ExperienceCard
                  key={`${item.role}-${item.company}`}
                  item={item}
                  index={index + previewCardCount}
                  isExtra
                  cardRef={index === 0 ? firstExtraRef : undefined}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="experience-actions">
          <button
            type="button"
            className="portfolio-button"
            onClick={toggle}
            aria-expanded={isExpanded}
          >
            {isExpanded ? 'Show Less Experience' : 'View All Experience'}
          </button>
        </div>
      </div>
    </section>
  )
}
