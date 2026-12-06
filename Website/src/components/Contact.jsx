import { useLayoutEffect, useRef, useState } from 'react'
import resumeFile from '../assets/contact/Resume.pdf'
import { siteContent } from '../content/siteContent'
import { TerminalHeading } from './TerminalHeading'

const EMAILJS_SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID
const EMAILJS_TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID
const EMAILJS_PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY
const emptyMessage = { name: '', email: '', message: '' }

const steps = [
  { key: 'name', prompt: 'What is your name?', type: 'text' },
  { key: 'email', prompt: 'What is your email?', type: 'email' },
  { key: 'message', prompt: 'What would you like to send?' },
]

const contactLinks = [
  { label: 'Résumé', name: 'resume', detail: 'PDF', href: resumeFile },
  { label: 'LinkedIn', name: 'linkedin', detail: 'hashebuljoy', href: 'https://www.linkedin.com/in/hashebuljoy/' },
  { label: 'GitHub', name: 'github', detail: 'lerple', href: 'https://github.com/lerple' },
]

const Contact = ({ hackerMode }) => {
  const { contact } = siteContent
  const [step, setStep] = useState(0)
  const field = steps[step]
  const fieldRef = useRef(null)
  const focusNextRef = useRef(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [formState, setFormState] = useState(emptyMessage)

  const updateField = (field) => (event) => {
    setSubmitError('')
    setFormState((current) => ({
      ...current,
      [field]: event.target.value,
    }))
  }

  useLayoutEffect(() => {
    if (focusNextRef.current) {
      fieldRef.current?.focus()
      focusNextRef.current = false
    }
  }, [step])

  const goToStep = (next) => {
    focusNextRef.current = true
    setSubmitError('')
    setStep(next)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    setIsSubmitted(false)
    if (!formState[field.key].trim()) {
      setSubmitError('Please enter a response to continue.')
      fieldRef.current?.focus()
      return
    }
    if (field.key === 'email' && fieldRef.current?.validity.typeMismatch) {
      setSubmitError('Please enter a valid email address.')
      fieldRef.current?.focus()
      return
    }
    if (step < steps.length - 1) {
      goToStep(step + 1)
      return
    }

    if (!EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID || !EMAILJS_PUBLIC_KEY) {
      setSubmitError(
        'Email sending is not configured yet. Add your EmailJS service ID, template ID, and public key in a local env file.',
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError('')

    try {
      const response = await window.fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          service_id: EMAILJS_SERVICE_ID,
          template_id: EMAILJS_TEMPLATE_ID,
          user_id: EMAILJS_PUBLIC_KEY,
          template_params: {
            name: formState.name,
            email: formState.email,
            message: formState.message,
            from_name: formState.name,
            reply_to: formState.email,
            submitted_at: new Date().toLocaleString(),
          },
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'EmailJS request failed.')
      }

      setIsSubmitted(true)
      setFormState(emptyMessage)
      goToStep(0)
    } catch (error) {
      setSubmitError('The message could not be sent right now. Please try again in a moment.')
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section id="contact" className="contact-section">
      <div className="contact-shell">
        <div className="contact-copy">
          <TerminalHeading className="contact-title" text={contact.title} glitchEnabled={hackerMode} />

          <div className="contact-terminal contact-directory">
            <div className="contact-terminal-bar" aria-hidden="true">
              <span className="home-terminal-lights"><i /><i /><i /></span>
              <span>links — ~/portfolio</span>
              <span />
            </div>
            <ul className="contact-directory-list" aria-label="Professional links">
              {contactLinks.map((link) => (
                <li key={link.name}>
                  <a className="contact-directory-link" href={link.href} target="_blank" rel="noreferrer"
                    aria-label={`${link.label} (opens in a new tab)`}>
                    <span className="contact-directory-branch" aria-hidden="true">
                      |--
                    </span>
                    <span>{link.name}</span>
                    <span className="contact-directory-detail" aria-hidden="true">[{link.detail}]</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="contact-panel contact-terminal">
          <div className="contact-terminal-bar" aria-hidden="true">
            <span className="home-terminal-lights"><i /><i /><i /></span>
            <span>contact — ~/portfolio</span>
            <span>{step + 1}/{steps.length}</span>
          </div>
          <div className="contact-terminal-body">
            <div className="contact-terminal-intro">
              <h3 className="contact-panel-title">{contact.panelTitle}</h3>
              <p className="contact-panel-text">{contact.panelText}</p>
            </div>
            <form className="contact-form" onSubmit={handleSubmit} noValidate>
              {step > 0 && (
                <dl className="contact-terminal-transcript">
                  {steps.slice(0, step).map(({ key }) => (
                    <div key={key}>
                      <dt>{key}</dt>
                      <dd>{formState[key]}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <label className="contact-field" key={field.key}>
                <span className="contact-field-label">{field.prompt}</span>
                <span className="contact-terminal-entry">
                  <span className="contact-terminal-chevron" aria-hidden="true">{'>'}</span>
                  <span className="contact-terminal-editor">
                    {field.key === 'message' ? (
                      <textarea ref={fieldRef} value={formState.message} onChange={updateField('message')}
                        className="contact-textarea" rows={3} placeholder=" " required disabled={isSubmitting}
                        aria-describedby={submitError ? 'contact-terminal-warning' : undefined} />
                    ) : (
                      <input ref={fieldRef} type={field.type} autoComplete={field.key}
                        value={formState[field.key]} onChange={updateField(field.key)}
                        className="contact-input" placeholder=" " required
                        aria-describedby={submitError ? 'contact-terminal-warning' : undefined} />
                    )}
                  </span>
                </span>
              </label>
              {submitError && <p id="contact-terminal-warning" className="contact-form-error" role="alert">{submitError}</p>}
              <div className="contact-form-actions">
                {step > 0 && (
                  <button type="button" className="contact-secondary-button" onClick={() => goToStep(step - 1)} disabled={isSubmitting}>
                    Back
                  </button>
                )}
                <button type="submit" className="contact-primary-button" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending…' : step === steps.length - 1 ? 'Send message' : 'Enter'}
                </button>
              </div>
              {isSubmitted && <p className="contact-terminal-success" role="status">Message sent.</p>}
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Contact
