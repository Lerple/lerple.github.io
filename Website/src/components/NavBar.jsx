import { useEffect, useState } from 'react'

const navItems = [
  { label: 'Home', href: '#home'},
  { label: 'Experience', href: '#experience' },
  { label: 'Projects', href: '#portfolio' },
  { label: 'Contact', href: '#contact' },
]

const openContact = (event) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const section = document.getElementById('contact')
  if (!section) return

  event.preventDefault()
  if (window.location.hash !== '#contact') window.history.pushState(null, '', '#contact')
  const alignment = window.getComputedStyle(section).scrollSnapAlign
  section.scrollIntoView({ block: alignment === 'start' ? 'start' : 'end' })
}

const NavBar = () => {
  const [activeSection, setActiveSection] = useState('home')

  useEffect(() => {
    const sectionIds = navItems.map(({ href }) => href.slice(1))

    const updateActiveSection = () => {
      const scrollPosition = window.scrollY + window.innerHeight * 0.32
      let currentSection = 'home'

      sectionIds.forEach((sectionId) => {
        const section = document.getElementById(sectionId)

        if (section && section.getBoundingClientRect().top + window.scrollY <= scrollPosition) {
          currentSection = sectionId
        }
      })

      const atPageEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      const contactBounds = document.getElementById('contact')?.getBoundingClientRect()
      if (atPageEnd || (contactBounds && contactBounds.bottom <= window.innerHeight + 2)) {
        currentSection = 'contact'
      }

      setActiveSection(currentSection)
    }

    updateActiveSection()
    window.addEventListener('scroll', updateActiveSection, { passive: true })
    window.addEventListener('resize', updateActiveSection)

    return () => {
      window.removeEventListener('scroll', updateActiveSection)
      window.removeEventListener('resize', updateActiveSection)
    }
  }, [])

  const isCollapsed = activeSection !== 'home'

  return (
    <nav aria-label="Portfolio sections" className={`site-nav ${isCollapsed ? 'is-collapsed' : ''}`}>
      <div className="site-nav-shell">
        <span className="site-nav-peek" aria-hidden="true" />
        <div className="site-nav-links">
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onClick={item.href === '#contact' ? openContact : undefined}
              aria-current={activeSection === item.href.slice(1) ? 'location' : undefined}
              className={`site-nav-link ${activeSection === item.href.slice(1) ? 'is-active' : ''}`}
            >
              <span aria-hidden="true">./</span>{item.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  )
}

export default NavBar
