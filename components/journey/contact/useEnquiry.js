'use client';

import { useCallback, useRef, useState } from 'react';

/* =====================================================
   The enquiry pipeline, unchanged from the site's contact
   form (components/contact/ContactForm.jsx):
     1. POST /api/otp-proxy  { action: 'send' }   → code by SMS
        (outside India the OTP service uses the email)
     2. POST /api/otp-proxy  { action: 'verify' }
     3. POST /api/enquiry-proxy                    → lead saved + team notified
   status: idle → sending → otp → verifying → received
           any step can fail → lost (with `error`)
===================================================== */

const post = async (url, body) => {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || json.message || 'Something went wrong. Please try again.');
  return json;
};

/** one message the team can read: the extra brief fields ride along on top */
const compose = (d) => {
  const head = [`Country: ${d.country}`, d.company && `Company: ${d.company}`, d.budget && `Budget: ${d.budget}`].filter(Boolean);
  return `${head.join('\n')}\n\n${d.message?.trim() || '(No project details given)'}`;
};

export default function useEnquiry() {
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const data = useRef(null);

  const send = useCallback(async (d) => {
    data.current = d;
    setError('');
    setStatus('sending');
    try {
      await post('/api/otp-proxy', {
        action: 'send',
        phone: d.phone,
        country: d.country,
        fullName: d.name,
        email: d.email,
        contactNumber: d.phone,
        subject: d.service,
        message: compose(d),
      });
      setStatus('otp');
    } catch (e) {
      setError(e.message || 'Unable to send the verification code.');
      setStatus('lost');
    }
  }, []);

  const verify = useCallback(async (otp) => {
    const d = data.current;
    if (!d || otp.length !== 4) return false;
    setError('');
    setStatus('verifying');
    try {
      await post('/api/otp-proxy', { action: 'verify', phone: d.phone, country: d.country, otp });
      await post('/api/enquiry-proxy', { fullName: d.name, email: d.email, contactNumber: d.phone, subject: d.service, message: compose(d) });
      data.current = null;
      setStatus('received');
      return true;
    } catch (e) {
      // a wrong code keeps the dialog open so it can be retried
      setError(e.message || 'Verification failed. Please try again.');
      setStatus('otp');
      return false;
    }
  }, []);

  const cancel = useCallback(() => {
    data.current = null;
    setError('');
    setStatus('idle');
  }, []);

  /** where the code was sent, for the dialog copy */
  const target = () => (data.current?.country && data.current.country !== 'India' ? data.current.email : `${data.current?.dial || ''} ${data.current?.phone || ''}`.trim());

  return { status, error, send, verify, cancel, target, setStatus };
}
