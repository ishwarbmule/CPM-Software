import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/app/brand";
import {
  COMPANY,
  LEGAL_SLUGS,
  LEGAL_TITLES,
  isLegalSlug,
  type LegalSlug,
} from "@/lib/legal";

// ---------------------------------------------------------------------------
// Public legal pages (Indian law: IT Act 2000, IT (Reasonable Security
// Practices) Rules 2011, DPDP Act 2023, Consumer Protection Act 2019 & E-
// Commerce Rules 2020, CGST/SGST Acts 2017, IT (Guidelines for Intermediaries
// and Digital Media Ethics Code) Rules 2021).
// ---------------------------------------------------------------------------

type Section = { h: string; p: string[] };

const CONTENT: Record<LegalSlug, Section[]> = {
  "privacy-policy": [
    {
      h: "1. Introduction",
      p: [
        `${COMPANY.name} ("we", "us", "our") operates ${COMPANY.product}, a software-as-a-service platform for construction project management. This Privacy Policy explains how we collect, use, store and protect personal data when you visit this website, sign in to the software, or contact us.`,
        "This Policy is published under the Information Technology Act, 2000, the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011 and the Digital Personal Data Protection Act, 2023.",
      ],
    },
    {
      h: "2. Data we collect",
      p: [
        "Account data: your name, username, phone number, role and firm affiliation, provided by your firm's administrator when your account is created.",
        "Usage data: records of your actions inside the software (tasks assigned, material requests raised, approvals given, photographs uploaded at sites) which are processed on behalf of your firm.",
        "Media: photographs you upload (proof of tasks, material dispatch, site progress) are stored on Cloudinary under your firm's folder.",
        "Login security data: hashed passwords (we never store passwords in readable form), failed-attempt counters and lockout timestamps.",
        "Commercial data: for buyers of the licence or subscription, name, billing address, GSTIN (when provided for tax invoices) and payment records.",
      ],
    },
    {
      h: "3. Purpose of processing",
      p: [
        "To provide the service: render your firm's projects, records and dashboards to authorised users only.",
        "To keep the audit trail: construction firms are required to maintain verifiable records; actions inside the software are logged with the acting user's identity.",
        "To communicate: service notifications (dispatches, receipts, approvals, alerts) and billing correspondence.",
        "To secure the platform: detecting unauthorised access attempts and abuse.",
      ],
    },
    {
      h: "4. Where your data lives",
      p: [
        "Database: managed cloud Postgres (Neon, hosted on AWS, region us-east-2) with encrypted connections (TLS) and channel binding.",
        "Media: Cloudinary (signed, server-authorised uploads).",
        "Passwords: hashed with a salted work-factor hash; session tokens are HMAC-signed and expire.",
        "We do not sell or rent personal data. We do not use your data to train any machine-learning model.",
      ],
    },
    {
      h: "5. Who can see what",
      p: [
        "Data is isolated per firm. Users of one firm can never read another firm's projects, vendors or financials; isolation is enforced server-side on every request.",
        "Role blindness: field roles (Site Engineer, Supervisor, Machine Operator) never receive pricing fields from the server, by design.",
        "Vendors see only delivery requests addressed to them, their own dispatches and their own invoice records.",
        "We (the software provider) access firm data only for support, on request of the firm owner, and never delete or export firm data without written authorisation from the firm owner.",
      ],
    },
    {
      h: "6. Retention and deletion",
      p: [
        "Firm data is retained while the firm's licence or subscription is active. On verified written request of the firm owner, we delete or export the firm's data within 30 days of the end of service.",
        "Audit logs required for verifiable construction records are retained per the firm's statutory obligations.",
      ],
    },
    {
      h: "7. Your rights",
      p: [
        "Under the Digital Personal Data Protection Act, 2023 you may request access, correction, completion or erasure of your personal data, and nominate another person to exercise your rights. Requests go to our Grievance Officer (see the Contact page); we respond within 30 days.",
        "Users of the software should route requests through their firm's administrator where the data was provided by the firm.",
      ],
    },
    {
      h: "8. Cookies and local storage",
      p: [
        "We use a single session cookie (and, where cookies are unavailable, local storage) to keep you signed in, plus a language preference in local storage. We use no advertising or third-party tracking cookies.",
      ],
    },
    {
      h: "9. Security practices",
      p: [
        "We follow ISO/IEC 27001-aligned reasonable security practices as required by the IT Rules, 2011: encrypted transport, hashed credentials, signed short-lived session tokens, per-firm authorisation checks on every API call, and audit logging.",
        "Report vulnerabilities to " + COMPANY.grievanceEmail + ". We acknowledge security reports within 72 hours.",
      ],
    },
    {
      h: "10. Changes",
      p: [
        `We may update this Policy; material changes will be announced on this page with a revised "last updated" date (${COMPANY.lastUpdated}).`,
      ],
    },
  ],

  "terms-conditions": [
    {
      h: "1. Agreement",
      p: [
        `These Terms & Conditions ("Terms") govern your use of ${COMPANY.product} operated by ${COMPANY.name}, ${COMPANY.address}. By signing in to the software or purchasing a licence or subscription, you accept these Terms.`,
      ],
    },
    {
      h: "2. Licence and scope",
      p: [
        "One licence covers one contracting firm (its users, projects, vendors and sites). You may not resell, sub-license or operate the software for third parties without written consent.",
        "The one-time purchase grants a perpetual licence to the software version current at purchase and one year of updates and support. The subscription grants the right to use the software during each paid billing block.",
        "We provide the software as-is with deployment assistance; your firm remains the data controller of all records entered by your team.",
      ],
    },
    {
      h: "3. Accounts and acceptable use",
      p: [
        "You are responsible for the confidentiality of usernames and passwords issued to your team, and for all actions taken under them.",
        "You must not: attempt to access other firms' data, probe or scan the platform, upload unlawful or infringing content, or use the software for any activity prohibited by Indian law.",
        "We may suspend accounts involved in unauthorised access attempts, pending investigation.",
      ],
    },
    {
      h: "4. Payments, invoicing and taxes",
      p: [
        "One-time licence: ₹2,50,000, GST as applicable at invoicing.",
        "Subscription: ₹12,000 per month plus GST at 18%, payable in advance in 6-month or yearly blocks as selected at purchase.",
        "A GST invoice is issued for every payment. Payments are made by bank transfer or the payment method shown on the invoice.",
        "Renewal reminders are sent 15 days before each block ends. Non-renewal pauses service at the block's expiry; data is retained per the Privacy Policy.",
      ],
    },
    {
      h: "5. Service availability and support",
      p: [
        "We target 99.5% monthly availability on cloud infrastructure. Planned maintenance is scheduled outside Indian business hours where possible.",
        "Support (first year included for one-time purchases; included while a subscription block is active) is available " + COMPANY.hours + " via email and WhatsApp.",
      ],
    },
    {
      h: "6. Intellectual property",
      p: [
        `All software, interface design and documentation remain the property of ${COMPANY.name}. Your firm's data remains your firm's property at all times.`,
      ],
    },
    {
      h: "7. Limitation of liability",
      p: [
        "The software is a record-keeping and coordination tool; it does not replace statutory registers required under any applicable labour, tax or contract law, and does not constitute legal, taxation or engineering advice.",
        "To the maximum extent permitted by law, our aggregate liability for any claim is limited to the fees paid by you in the 12 months preceding the claim. We are not liable for indirect or consequential losses, including loss of profit or delay costs on your projects.",
      ],
    },
    {
      h: "8. Termination",
      p: [
        "You may stop using the service at any time; refunds follow the Refund & Cancellation Policy.",
        "We may terminate for material breach (including non-payment or abuse) after 15 days' written notice to remedy.",
      ],
    },
    {
      h: "9. Governing law",
      p: [
        `These Terms are governed by the laws of India. Courts at ${COMPANY.jurisdiction} have exclusive jurisdiction.`,
      ],
    },
  ],

  "refund-cancellation": [
    {
      h: "1. Scope",
      p: [
        `This policy applies to purchases of ${COMPANY.product}: one-time lifetime licences and subscription billing blocks. It is published in compliance with the Consumer Protection Act, 2019 and the Consumer Protection (E-Commerce) Rules, 2020.`,
      ],
    },
    {
      h: "2. One-time licence refund",
      p: [
        "You may cancel a one-time licence purchase within 7 days of payment for a full refund, provided onboarding/deployment has not started.",
        "If deployment assistance has already begun, we refund the payment less the cost of work performed (communicated transparently before deduction).",
        "After 7 days, the licence is non-refundable; the software remains usable for its lifetime as per the Terms.",
      ],
    },
    {
      h: "3. Subscription cancellation",
      p: [
        "A billing block (6 or 12 months) is payable in advance and is non-refundable once provisioned, because the entire block's capacity is reserved for your firm.",
        "You may cancel automatic intent to renew any time before the next block starts; simply let the current block lapse, or write to " + COMPANY.supportEmail + ".",
        "If we fail to provide the service for more than 7 consecutive days (other than for reasons on your side or force majeure), we credit the affected days to your next block or refund the corresponding pro-rata amount, at your choice.",
      ],
    },
    {
      h: "4. How refunds are processed",
      p: [
        "Approved refunds are returned through the original payment method within 10 working days of approval. Applicable taxes (GST) on refunded amounts are adjusted as per GST law via a credit note.",
        "Refund requests go to " + COMPANY.supportEmail + " with your invoice number and reason; we acknowledge within 48 hours and decide within 7 working days.",
      ],
    },
    {
      h: "5. Grievance",
      p: [
        `Unresolved refund or cancellation disputes may be escalated to our Grievance Officer (see Contact & Grievance Officer) or to the National Consumer Helpline (1915 / consumerhelpline.gov.in).`,
      ],
    },
  ],

  "delivery-policy": [
    {
      h: "1. Digital delivery",
      p: [
        `${COMPANY.product} is delivered as a hosted web application. No physical goods are shipped.`,
        "Within 24 to 48 working hours of confirmed payment we deliver, by email and WhatsApp: your firm workspace, administrator account, team accounts for every role, vendor app accounts, and a GST invoice.",
      ],
    },
    {
      h: "2. Onboarding",
      p: [
        "Deployment includes: creating your firm (GST or non-GST), adding your projects, importing vendor master data, creating staff accounts for all nine portals, and a live walkthrough (up to 2 hours, online) for your team.",
        "Vendors and site staff need only a phone with a browser; there is nothing to install.",
      ],
    },
    {
      h: "3. Delivery timeline summary",
      p: [
        "Payment confirmation: same day (bank transfer credited hours / UPI instant).",
        "Workspace and accounts provisioned: within 24 to 48 working hours.",
        "Onboarding walkthrough: scheduled within 3 working days at your convenience.",
        "Support channels remain open for the whole of the first year (one-time licence) or the active block (subscription).",
      ],
    },
    {
      h: "4. If delivery is delayed",
      p: [
        "If we miss the delivery window for reasons on our side, write to " + COMPANY.supportEmail + "; the delay period is credited to you, or you may cancel under the Refund & Cancellation Policy.",
      ],
    },
  ],

  "contact-grievance": [
    {
      h: "1. Contact us",
      p: [
        `For sales, onboarding or product questions: email ${COMPANY.supportEmail} or call ${COMPANY.phone} (${COMPANY.hours}).`,
        `Agency: ${COMPANY.name} - digital marketing, web development, design and AI automation (domainexpansion.in). DE-CPM is a Domain Expansion product, built alongside the agency's client work.`,
        `Founder & CEO: ${COMPANY.proprietor}.`,
        `GSTIN: ${COMPANY.gstin} (GST-registered, Kolhapur, Maharashtra).`,
        `Postal address: ${COMPANY.name}, ${COMPANY.address}.`,
      ],
    },
    {
      h: "2. Grievance Officer (required under the IT Act, 2000 and IT Rules, 2021)",
      p: [
        `Name: ${COMPANY.proprietor} (${COMPANY.proprietorRole})`,
        `Email: ${COMPANY.grievanceEmail}`,
        `Phone: ${COMPANY.phone} (${COMPANY.hours})`,
        `Address: ${COMPANY.name}, ${COMPANY.address}`,
      ],
    },
    {
      h: "3. How complaints are handled",
      p: [
        "We acknowledge every grievance within 24 hours and resolve it within 30 days as required by the IT (Guidelines for Intermediaries and Digital Media Ethics Code) Rules, 2021.",
        "Please include: your name, firm, the username concerned, a description of the issue and any supporting material (invoice numbers, screenshots).",
      ],
    },
    {
      h: "4. Escalation",
      p: [
        "If you are not satisfied with our resolution you may escalate to the Grievance Appellate Committee (GAC) established under the IT Rules, 2021, via the government's sahakyar portal, or approach Consumer Commissions for consumer disputes.",
      ],
    },
    {
      h: "5. Security reports",
      p: [
        `Found a vulnerability? Email ${COMPANY.grievanceEmail} with reproduction steps. We acknowledge within 72 hours and will not pursue good-faith research.`,
      ],
    },
  ],
};

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isLegalSlug(slug)) return { title: "Not found" };
  return {
    title: `${LEGAL_TITLES[slug]} | DE-CPM`,
    description: `${LEGAL_TITLES[slug]} for DE-CPM Construction Project Management Software, ${COMPANY.name}.`,
  };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const sections = CONTENT[slug];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1000px] items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="font-semibold tracking-tight">DE-CPM</span>
          </Link>
          <Button asChild variant="ghost" size="sm" className="ml-auto gap-1.5">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex-1">
        <article className="mx-auto max-w-[1000px] px-4 py-12 sm:px-6">
          <p className="text-sm text-muted-foreground">Last updated: {COMPANY.lastUpdated}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tighter sm:text-4xl">{LEGAL_TITLES[slug]}</h1>
          <div className="mt-8 space-y-10">
            {sections.map((s) => (
              <section key={s.h}>
                <h2 className="text-lg font-semibold tracking-tight">{s.h}</h2>
                <div className="mt-3 space-y-3">
                  {s.p.map((para, i) => (
                    <p key={i} className="leading-relaxed text-muted-foreground">
                      {para}
                    </p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <nav aria-label="Other legal pages" className="mt-14 rounded-xl border border-border bg-muted/40 p-6">
            <p className="text-sm font-semibold">Other policies</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {LEGAL_SLUGS.filter((s) => s !== slug).map((s) => (
                <li key={s}>
                  <Link href={`/legal/${s}`} className="hover:text-foreground underline-offset-4 hover:underline">
                    {LEGAL_TITLES[s]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </article>
      </main>

      <footer className="mt-auto border-t border-border bg-muted/40">
        <div className="mx-auto max-w-[1000px] px-4 py-6 text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} {COMPANY.name}. All rights reserved. Governing law: India; courts at {COMPANY.jurisdiction}.
        </div>
      </footer>
    </div>
  );
}
