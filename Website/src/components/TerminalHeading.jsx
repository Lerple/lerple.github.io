import { useEffect, useRef, useState } from 'react'

export function TerminalText({ text, count, active }) {
  return (
    <span className="terminal-typing">
      <span className="terminal-typing-full">{text}</span>
      <span className="terminal-typing-visible" aria-hidden="true">
        {text.slice(0, count)}
        {active && count < text.length && <span className="terminal-typing-caret" />}
      </span>
    </span>
  )
}

export function TerminalHeading({ className, text, glitchEnabled = false }) {
  const headingRef = useRef(null)
  const [count, setCount] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0
  )

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer
    const start = () => {
      let next = 0
      timer = window.setInterval(() => {
        next += 1
        setCount(next)
        if (next >= text.length) window.clearInterval(timer)
      }, 45 / 0.95)
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      start()
    }, { threshold: 0.5 })
    observer.observe(headingRef.current)
    return () => {
      observer.disconnect()
      window.clearInterval(timer)
    }
  }, [text])

  useEffect(() => {
    if (!glitchEnabled || count < text.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const heading = headingRef.current
    const lettering = heading.querySelector('.terminal-typing-visible')
    let timer
    let animation
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (!document.hidden) {
          animation = lettering.animate([
            { transform: 'none', textShadow: 'none' },
            { transform: 'translate(-4px, 1px) skewX(-7deg)', textShadow: '4px 0 #38e975, -2px 0 #4acccc' },
            { transform: 'translate(4px, -1px)', clipPath: 'inset(18% 0 14% 0)', textShadow: '-4px 0 #38e975' },
            { transform: 'none', clipPath: 'inset(0)', textShadow: 'none' },
          ], { duration: 230, easing: 'steps(2, end)' })
        }
        schedule()
      }, 4500 + Math.random() * 7500)
    }

    const observer = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer)
      if (entry.isIntersecting) schedule()
      else animation?.cancel()
    }, { threshold: 0.5 })
    observer.observe(heading)

    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
      animation?.cancel()
    }
  }, [count, glitchEnabled, text.length])

  return (
    <h2 ref={headingRef} className={`${className} terminal-heading`}>
      <span className="section-prompt" aria-hidden="true">{'>'}</span>
      <TerminalText text={text} count={count} active={count > 0} />
    </h2>
  )
}
