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

export function TerminalHeading({ className, text }) {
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

  return (
    <h2 ref={headingRef} className={`${className} terminal-heading`}>
      <span className="section-prompt" aria-hidden="true">{'>'}</span>
      <TerminalText text={text} count={count} active={count > 0} />
    </h2>
  )
}
