
"use client";

import { useRef, useState } from "react";
import { nameError, emailError, phoneError, localDigits } from "@/lib/journey/contact-data";
import "./career.css";

const MAX_RESUME = 10 * 1024 * 1024;
const RESUME_EXT = /\.(pdf|docx?)$/i;

function validate(form) {
  const get = (k) => String(form.elements[k]?.value ?? "");
  const e = {};
  const nm = nameError(get("name"));
  if (nm) e.name = nm;
  const em = emailError(get("email"));
  if (em) e.email = em;
  const ph = phoneError(get("phone"), "India");
  if (ph) e.phone = get("phone").trim() ? "Please enter a valid 10-digit mobile number." : ph;
  const file = form.elements.resume?.files?.[0];
  if (!file) e.resume = "Please upload your resume.";
  else if (!RESUME_EXT.test(file.name)) e.resume = "Only PDF, DOC or DOCX files are allowed.";
  else if (file.size > MAX_RESUME) e.resume = "Resume too large. Maximum size is 10 MB.";
  if (!get("coverLetter").trim()) e.coverLetter = "Please tell us a little about yourself.";
  return e;
}

const FieldError = ({ id, msg }) =>
  msg ? (
    <p className="career-field-error" id={id} role="alert">
      {msg}
    </p>
  ) : null;

const jobs = [
  "Full Stack Developer",
  "AI Video Generation Artist",
  "Sales Executive - Media Agency",
  "Media Sales Manager",
  "Media Influencer Coordinator",
  "SEO Executive",
  "SEO Intern",
  "Marketing Executive",
  "Content Creator Lifestyle",
  "Video Editor - CGI Specialist",
  "Social Media Executive (SPOC)",
  "Senior Video Editor",
  "UI/UX Designer",
  "Frontend Developer",
  "Backend Developer",
];

export default function CareerPage() {
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [positionOpen, setPositionOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState("");
  const [resumeName, setResumeName] = useState("");
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const successRef = useRef(null);

  const clearError = (k) =>
    errors[k] &&
    setErrors((prev) => {
      const next = { ...prev };
      delete next[k];
      return next;
    });
  const invalid = (k) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `${k}-err` } : {});

  // Handle mouse wheel scrolling inside the dropdown
const handleDropdownWheel = (event) => {
  const dropdown = event.currentTarget;

  dropdown.scrollTop += event.deltaY;

  event.preventDefault();
  event.stopPropagation();
};

  // Handle application submission
const handleSubmit = async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const errs = validate(form);
    if (!selectedJob) errs.jobId = "Please choose a position.";
    setErrors(errs);
    if (Object.keys(errs).length) {
      setMessage("");
      const first = Object.keys(errs)[0];
      form.querySelector(first === "jobId" ? "#position" : first === "resume" ? ".career-upload" : `[name="${first}"]`)?.focus();
      return;
    }

    const formData = new FormData(form);
    formData.set("name", String(formData.get("name")).trim().replace(/\s+/g, " "));
    formData.set("phone", localDigits(String(formData.get("phone")), "India"));

    setSubmitting(true);
    setMessage("");

    try {
      const response = await fetch("/api/careers/submit", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error || "Unable to submit your application."
        );
      }

      setMessage("");
      form.reset();
      setSelectedJob("");
      setResumeName("");
      setPositionOpen(false);
      setSubmitted(true);
      requestAnimationFrame(() => {
        const el = successRef.current;
        if (!el) return;
        if (window.__lenis) window.__lenis.scrollTo(el, { offset: -120, duration: 1 });
        else el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      });

    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );

      setMessageType("error");

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="career-page">
      <div className="career-container">

        {/* LEFT SECTION */}

        <section className="career-left">
          <span className="career-tag">CAREERS</span>

          <h1>
            Create What's Next.
            <br />
            <span>Make an Impact.</span>
          </h1>

          <p className="career-intro">
            At Contenaissance, we bring creativity, technology, and
            artificial intelligence together to build meaningful
            digital experiences.
          </p>

          <div className="career-highlight">
            <span className="career-highlight-label">
              JOIN THE CREATIVE REVOLUTION
            </span>

            <h2>Great ideas start with great people.</h2>

            <p>
              We're looking for curious minds, creative thinkers,
              and passionate professionals who want to challenge
              conventions, explore new possibilities, and create
              work that makes a difference.
            </p>

            <div className="career-tags">
              <span>AI & Technology</span>
              <span>Creative & Design</span>
              <span>Marketing</span>
              <span>Video Production</span>
              <span>Design & Development</span>
            </div>
          </div>

          <div className="career-note">
            <span>HAVE A DIFFERENT SKILL SET?</span>

            <p>We would still love to hear from you.</p>

            <a href="mailto:info@ritzmediaworld.com">
              Connect with us ↗
            </a>
          </div>
        </section>

        {/* RIGHT FORM SECTION */}

        <section className="career-form-wrapper">

          <div className="career-form-header">
            <div>
              <span>CAREER OPPORTUNITY</span>
              <h2>Let's work together.</h2>
            </div>

            <p>
              Fields marked <b>*</b> are required
            </p>
          </div>

          {submitted ? (
            <div className="career-success" ref={successRef} tabIndex={-1} role="status" aria-live="polite">
              <span className="career-success-icon" aria-hidden="true">✓</span>
              <h3>Application submitted!</h3>
              <p>
                Thank you for applying. Our hiring team will review your
                profile and get back to you if there is a match.
              </p>
              <button type="button" onClick={() => setSubmitted(false)}>
                Submit another application
              </button>
            </div>
          ) : (
          <form
            className="career-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="career-form-grid">

              {/* FULL NAME */}

              <div className="career-field">
                <label htmlFor="fullName">
                  FULL NAME <b>*</b>
                </label>

                <input
                  id="fullName"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  maxLength={60}
                  onChange={() => clearError("name")}
                  required
                  {...invalid("name")}
                />
                <FieldError id="name-err" msg={errors.name} />
              </div>

              {/* EMAIL */}

              <div className="career-field">
                <label htmlFor="email">
                  EMAIL ADDRESS <b>*</b>
                </label>

                <input
                  id="email"
                  type="email"
                  name="email"
                  placeholder="Enter your email address"
                  autoComplete="email"
                  onChange={() => clearError("email")}
                  required
                  {...invalid("email")}
                />
                <FieldError id="email-err" msg={errors.email} />
              </div>

              {/* PHONE */}

              <div className="career-field">
                <label htmlFor="phone">
                  PHONE NUMBER <b>*</b>
                </label>

                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  placeholder="10-digit mobile number"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  onChange={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10);
                    clearError("phone");
                  }}
                  required
                  {...invalid("phone")}
                />
                <FieldError id="phone-err" msg={errors.phone} />
              </div>

              {/* CUSTOM POSITION DROPDOWN */}

              <div className="career-field career-position-field">

                <label htmlFor="position">
                  APPLYING FOR <b>*</b>
                </label>

                {/* Value submitted to API */}

                <input
                  type="hidden"
                  name="jobId"
                  value={selectedJob}
                />

                <div className="career-custom-select">

                  <button
                    type="button"
                    id="position"
                    className={`career-select-trigger ${
                      positionOpen ? "active" : ""
                    }`}
                    onClick={() =>
                      setPositionOpen((prev) => !prev)
                    }
                    aria-expanded={positionOpen}
                    aria-haspopup="listbox"
                  >
                    <span>
                      {selectedJob || "Choose a position"}
                    </span>

                    <span className="career-select-arrow">
                      ⌄
                    </span>
                  </button>

                  {positionOpen && (
                    <div
                      className="career-options-list"
                      role="listbox"
                      aria-label="Available positions"
                      onWheel={handleDropdownWheel}
                    >
                      {jobs.map((job) => (
                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedJob === job}
                          key={job}
                          className={`career-option ${
                            selectedJob === job ? "selected" : ""
                          }`}
                          onClick={() => {
                            setSelectedJob(job);
                            setPositionOpen(false);
                            clearError("jobId");
                          }}
                        >
                          {job}
                        </button>
                      ))}
                    </div>
                  )}

                </div>
                <FieldError id="jobId-err" msg={errors.jobId} />
              </div>

            </div>

            {/* RESUME UPLOAD */}

            <div className="career-field career-upload-field">

              <label htmlFor="resume">
                UPLOAD RESUME <b>*</b>
              </label>

              <label
                className={`career-upload${resumeName ? " has-file" : ""}`}
                htmlFor="resume"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    document.getElementById("resume")?.click();
                  }
                }}
              >
                <span className="career-upload-icon" aria-hidden="true">
                  {resumeName ? "✓" : "↑"}
                </span>

                <span>
                  <strong>{resumeName || "Upload your resume"}</strong>

                  <small>
                    {resumeName
                      ? "File selected · Click to change"
                      : "PDF, DOC or DOCX · Maximum 10 MB"}
                  </small>
                </span>
              </label>

              <input
                id="resume"
                className="career-file-input"
                type="file"
                name="resume"
                accept=".pdf,.doc,.docx"
                required
                onChange={(e) => {
                  setResumeName(e.target.files?.[0]?.name || "");
                  clearError("resume");
                }}
                {...invalid("resume")}
              />
              <FieldError id="resume-err" msg={errors.resume} />

            </div>

            {/* COVER LETTER */}

            <div className="career-field">

              <label htmlFor="message">
                TELL US ABOUT YOURSELF <b>*</b>
              </label>

              <textarea
                id="message"
                name="coverLetter"
                placeholder="Tell us about your experience, skills and what you bring to the team..."
                rows={4}
                onChange={() => clearError("coverLetter")}
                required
                {...invalid("coverLetter")}
              />
              <FieldError id="coverLetter-err" msg={errors.coverLetter} />

            </div>

            {/* SUBMIT */}

            <div className="career-submit">

              <button
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Submitting..."
                  : "Submit Application"}

                {!submitting && <span>↗</span>}
              </button>

              <p>
                Your information will only be shared
                with our hiring team.
              </p>

            </div>

            {/* SUCCESS / ERROR MESSAGE */}

            {message && (
              <p
                className={`career-message ${messageType}`}
                role="status"
                aria-live="polite"
              >
                {message}
              </p>
            )}

          </form>
          )}

        </section>

      </div>
    </main>
  );
}
