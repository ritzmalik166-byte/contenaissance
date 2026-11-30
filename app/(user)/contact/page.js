import ContactJourney from '@/components/journey/contact/ContactJourney';
import { site } from '@/lib/journey/contact-data';

export const metadata = {
  title: "Contact Contenaissance | Start Your Creative Project",
  description:
    "Get in touch with Contenaissance for AI video production, creative services, branding, digital content and marketing projects. Let's build something extraordinary.",
    keywords: [
      "contact Contenaissance", " AI creative agency", " AI video production", " creative agency India", " AI content creation", " branding services", " digital marketing agency", " creative production agency", " brand films", " creative collaboration"
    ],
  alternates: {
    canonical: "https://www.contenaissance.com/contact",
  },
};

const contactSchema = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact Contenaissance",
  url: "https://www.contenaissance.com/contact",
  mainEntity: {
    "@type": "Organization",
    name: "Contenaissance",
    url: "https://www.contenaissance.com/",
    email: site.email,
    telephone: site.phone,
    address: site.address,
    contactPoint: { "@type": "ContactPoint", telephone: site.phone, email: site.email, contactType: "customer service", areaServed: "IN" },
  },
};

export default function ContactPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contactSchema) }} />
      <ContactJourney />
    </>
  );
}
