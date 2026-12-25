import { useState, useEffect, useRef } from 'react';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ContactForm() {
  const timerRef = useRef(null);
  const isMountedRef = useRef(true);
  const abortControllerRef = useRef(null);
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [status, setStatus] = useState('idle'); // 'idle' | 'sending' | 'success' | 'error'
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const scheduleIdleReset = (delayMs) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (isMountedRef.current) {
        setStatus('idle');
        setErrorMessage('');
      }
    }, delayMs);
  };

  const handleFieldChange = (field) => (e) => {
    const value = e.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (status === 'error' || status === 'success') {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setStatus('idle');
      setErrorMessage('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'sending') return;

    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedMessage = formData.message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setStatus('error');
      setErrorMessage('Please fill in your name, email, and message.');
      scheduleIdleReset(6000);
      return;
    }

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setStatus('error');
      setErrorMessage('Please enter a valid email address.');
      scheduleIdleReset(6000);
      return;
    }

    if (timerRef.current) clearTimeout(timerRef.current);
    setStatus('sending');
    setErrorMessage('');

    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    let timedOut = false;
    const requestTimeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);

    try {
      const response = await fetch('https://formsubmit.co/ajax/gowtham.proworkspace@gmail.com', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          _subject: `New Portfolio Message from ${trimmedName}`,
          _template: 'table',
          _captcha: 'false',
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!isMountedRef.current) return;

      if (response.ok && (data.success === 'true' || data.success === true)) {
        setStatus('success');
        setFormData({ name: '', email: '', message: '' });
        scheduleIdleReset(6000);
      } else {
        const apiMessage =
          typeof data.message === 'string' && data.message.trim().length > 0 && data.message.length <= 160
            ? data.message.trim()
            : '';
        throw new Error(apiMessage || 'Server returned an error');
      }
    } catch (err) {
      if (err.name === 'AbortError' && !timedOut) return;
      console.error('Contact submission error:', err);
      if (!isMountedRef.current) return;
      setStatus('error');
      if (timedOut) {
        setErrorMessage('Request timed out. Please try again in a moment.');
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setErrorMessage('You appear to be offline. Please check your connection.');
      } else if (responseErrorMessage(err)) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Could not send message. Please try again in a moment.');
      }
      scheduleIdleReset(8000);
    } finally {
      clearTimeout(requestTimeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  return (
    <div className="contact-form-container scroll-reveal">
      <form className="contact-form portfolio-card" onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="contact-name">Name</label>
          <input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            placeholder="Your name"
            value={formData.name}
            onChange={handleFieldChange('name')}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="contact-email">Email</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="your@email.com"
            value={formData.email}
            onChange={handleFieldChange('email')}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            maxLength={3000}
            placeholder="Tell me about your project..."
            rows={5}
            value={formData.message}
            onChange={handleFieldChange('message')}
            required
          />
        </div>
        <button
          type="submit"
          disabled={status === 'sending'}
          className={`btn btn-primary contact-submit ${status === 'success' ? 'submitted' : ''} ${status === 'error' ? 'error' : ''}`}
        >
          {status === 'sending' && 'Sending Message...'}
          {status === 'success' && '✓ Message Sent!'}
          {status === 'error' && '✕ Failed to Send — Retry'}
          {status === 'idle' && 'Send Message'}
        </button>
        {status === 'error' && (
          <p className="contact-error-msg" role="alert" aria-live="assertive">
            {errorMessage}
          </p>
        )}
        {status === 'success' && (
          <p className="contact-success-msg" role="status" aria-live="polite">
            Thank you! Your message has been sent successfully.
          </p>
        )}
      </form>
    </div>
  );
}

function responseErrorMessage(err) {
  return (
    err &&
    typeof err.message === 'string' &&
    err.message !== 'Server returned an error' &&
    err.message !== 'Failed to fetch' &&
    !/networkerror|load failed/i.test(err.message) &&
    err.message.length <= 160
  );
}
