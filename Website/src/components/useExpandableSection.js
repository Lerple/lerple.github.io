import { useEffect, useRef, useState } from 'react'

export const previewCardCount = 3
const mobileWidth = 768
const navOffset = 96
const scrollDuration = 560

export function useExpandableSection() {
  const [isExpanded, setIsExpanded] = useState(false)
  const lastPreviewRef = useRef(null)
  const firstExtraRef = useRef(null)
  const frameRef = useRef(0)

  useEffect(() => () => window.cancelAnimationFrame(frameRef.current), [])

  const scrollToCard = (card) => {
    if (!card) return

    const startedAt = performance.now()
    const startY = window.scrollY

    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / scrollDuration)
      const eased = 1 - Math.pow(1 - progress, 3)
      // An expanding card moves during the same animation.
      const targetY = card.getBoundingClientRect().top + window.scrollY - navOffset
      window.scrollTo({ top: startY + (targetY - startY) * eased, behavior: 'auto' })
      frameRef.current = progress < 1 ? window.requestAnimationFrame(step) : 0
    }

    frameRef.current = window.requestAnimationFrame(step)
  }

  const toggle = () => {
    window.cancelAnimationFrame(frameRef.current)
    frameRef.current = 0

    const nextExpanded = !isExpanded
    setIsExpanded(nextExpanded)
    window.dispatchEvent(new Event('meteor-burst'))
    if (window.innerWidth <= mobileWidth) return

    if (nextExpanded) {
      frameRef.current = window.requestAnimationFrame(() => {
        frameRef.current = 0
        scrollToCard(firstExtraRef.current)
      })
    } else {
      scrollToCard(lastPreviewRef.current)
    }
  }

  return { isExpanded, toggle, lastPreviewRef, firstExtraRef }
}
