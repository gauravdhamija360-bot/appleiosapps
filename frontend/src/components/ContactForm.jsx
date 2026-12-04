import { useEffect, useRef, useState } from 'react';
import { Mail, Clock, MessageCircle, ShieldCheck, CheckCircle2, Send } from 'lucide-react';
import { appTypeOptions, budgetOptions, timelineOptions, engagementOptions, brand } from '../data.js';
import { Reveal } from './Sections.jsx';
import { track, getAttribution, getVisitorId } from '../analytics.js';

const empty = { name: '', email: '', phone: '', company: '', appType: '', engagement: '', budget: '', timeline: '', message: '' };

function validate(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = 'Please enter your name';
  if (!/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Please enter a valid email';
  if (!v.appType) e.appType = 'Choose the kind of app';
  if (v.message.trim().length < 10) e.message = 'Add a few words about your idea (at least 10 characters)';
  return e;
}

export default function ContactForm() {
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const [serverError, setServerError] = useState('');

  const set = (k) => (e) => setValues({ ...values, [k]: e.target.value });
  const [prefilled, setPrefilled] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // The hero's quick-start buttons choose the app type here, then bring the visitor to the form.
  useEffect(() => {
    const onPrefill = (e) => {
      const appType = e.detail?.appType;
      if (appType) { setValues((v) => ({ ...v, appType })); setErrors((x) => ({ ...x, appType: undefined })); setPrefilled(true); }
      setState((st) => (st === 'done' ? 'idle' : st));
      const form = document.getElementById('quote-form');
      if (form) {
        // Glide when the form is close; jump when it's far down a long page so the visitor isn't kept waiting.
        const far = Math.abs(form.getBoundingClientRect().top) > 4000;
        form.scrollIntoView({ behavior: far ? 'instant' : 'smooth', block: 'start' });
      }
      setTimeout(() => document.getElementById('f-name')?.focus({ preventScroll: true }), 700);
    };
    window.addEventListener('quote-prefill', onPrefill);
    return () => window.removeEventListener('quote-prefill', onPrefill);
  }, []);
  const startedRef = useRef(false);
  const onFormFocus = (e) => {
    if (startedRef.current) return;
    startedRef.current = true;
    track('form_start', { form_name: 'quote_request', first_field: e.target.id?.replace('f-', '') });
  };
  // Non-personal details about the lead, safe to send to analytics.
  const leadParams = (v) => ({
    form_name: 'quote_request',
    app_type: v.appType,
    engagement_model: v.engagement || '(not set)',
    budget_range: v.budget || '(not set)',
    timeline: v.timeline || '(not set)',
    has_phone: Boolean(v.phone.trim()),
    has_company: Boolean(v.company.trim()),
  });

  async function submit(e) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) {
      track('form_validation_error', { form_name: 'quote_request', error_fields: Object.keys(found).join(',') });
      return;
    }
    setState('sending');
    setServerError('');
    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, attribution: getAttribution(), visitorId: getVisitorId() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(res.status === 429 ? 'Too many requests — please try again in a few minutes.' : data.error || 'Could not send your message.');
      }
      track('generate_lead', { ...leadParams(values), lead_source: 'contact_form' });
      setState('done');
      setValues(empty);
    } catch (err) {
      track('form_submit_error', { form_name: 'quote_request', error_message: err.message.slice(0, 100) });
      setServerError(err.message);
      setState('error');
    }
  }

  const Field = ({ name, label, children, full }) => (
    <div className={`field${full ? ' full' : ''}${errors[name] ? ' invalid' : ''}`}>
      <label htmlFor={`f-${name}`}>{label}</label>
      {children}
      {errors[name] && <div className="err">{errors[name]}</div>}
    </div>
  );

  const select = (name, options, placeholder) => (
    <select id={`f-${name}`} value={values[name]} onChange={set(name)}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );

  return (
    <section className="section bg-gray" id="contact">
      <div className="container contact">
        <Reveal className="contact-info">
          <p className="eyebrow">Get a quote</p>
          <h2 className="title">What kind of iOS app <br />do you need?</h2>
          <p className="subtitle" style={{ margin: 0 }}>
            Leave your question or project idea. We build fast — and we’ll contact you very shortly with next steps.
          </p>
          <ul className="contact-points">
            <li><span className="ico"><Clock size={20} /></span><div><strong>Reply within 24 hours</strong><span>Usually much sooner, with a tailored plan and quote.</span></div></li>
            <li><span className="ico"><MessageCircle size={20} /></span><div><strong>Prefer to chat?</strong><span>Our live chat is open — talk to our AI assistant or a team member.</span></div></li>
            <li><span className="ico"><ShieldCheck size={20} /></span><div><strong>Your idea is safe</strong><span>Happy to sign an NDA before we discuss details.</span></div></li>
            <li><span className="ico"><Mail size={20} /></span><div><strong>Email us directly</strong><span><a href={`mailto:${brand.email}`}>{brand.email}</a></span></div></li>
          </ul>
        </Reveal>

        <Reveal className="form" delay={120}>
          {state === 'done' ? (
            <div className="success" role="status">
              <CheckCircle2 size={56} />
              <h3 style={{ fontSize: 28, margin: '0 0 8px' }}>Thank you — message received!</h3>
              <p style={{ color: 'var(--ink-2)', margin: '0 0 24px' }}>Our team will contact you very shortly. Meanwhile, feel free to keep chatting with us.</p>
              <button className="btn btn-secondary" onClick={() => { startedRef.current = false; setState('idle'); }}>Send another message</button>
            </div>
          ) : (
            <form id="quote-form" onSubmit={submit} onFocus={onFormFocus} noValidate>
              {prefilled && values.appType && (
                <div className="form-prefill" role="status"><CheckCircle2 size={16} /> <span><strong>{values.appType}</strong> selected. Add your name, email and a line about your idea. That's it, and we'll send your free quote within 24 hours.</span></div>
              )}
              <div className="form-grid">
                {Field({ name: 'name', label: 'Your name *', children: <input id="f-name" autoComplete="name" value={values.name} onChange={set('name')} /> })}
                {Field({ name: 'email', label: 'Email *', children: <input id="f-email" type="email" autoComplete="email" value={values.email} onChange={set('email')} /> })}
                {Field({ name: 'appType', label: 'What do you want to build? *', full: true, children: select('appType', appTypeOptions, 'Choose an app type…') })}
                {Field({ name: 'message', label: 'Your idea in a sentence or two *', full: true, children: (
                  <textarea id="f-message" rows={3} placeholder="e.g. A shopping app for my clothing store with Apple Pay and order tracking." value={values.message} onChange={set('message')} />
                ) })}
              </div>
              {!showMore ? (
                <button type="button" className="form-more" onClick={() => { setShowMore(true); track('form_more_details', { form_name: 'quote_request' }); }}>
                  + Add phone, budget or timeline <span>(optional)</span>
                </button>
              ) : (
                <div className="form-grid form-extra">
                  {Field({ name: 'phone', label: 'Phone / WhatsApp', children: <input id="f-phone" type="tel" autoComplete="tel" value={values.phone} onChange={set('phone')} /> })}
                  {Field({ name: 'company', label: 'Company', children: <input id="f-company" autoComplete="organization" value={values.company} onChange={set('company')} /> })}
                  {Field({ name: 'budget', label: 'Estimated budget', children: select('budget', budgetOptions, 'Select…') })}
                  {Field({ name: 'timeline', label: 'Timeline', children: select('timeline', timelineOptions, 'When do you want to launch?') })}
                  {Field({ name: 'engagement', label: 'How would you like to work?', full: true, children: select('engagement', engagementOptions, 'Select…') })}
                </div>
              )}
              {state === 'error' && <div className="form-alert error" role="alert">{serverError}</div>}
              <div className="form-footer">
                <small>Free quote within 24 hours · We’ll only use your details to reply to you.</small>
                <button className="btn hx-btn" disabled={state === 'sending'}>
                  {state === 'sending' ? 'Sending…' : <>Get my free quote <Send size={16} /></>}
                </button>
              </div>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}
