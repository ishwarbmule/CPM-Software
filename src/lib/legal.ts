/**
 * Company identity used across the public legal pages. Edit these values once
 * and every legal page picks them up.
 */
export const COMPANY = {
  name: "DE-CPM Technologies",
  product: "DE-CPM (Construction Project Management Software)",
  proprietor: "Ishwar Mule",
  address: "Kolhapur, Maharashtra, India",
  supportEmail: "support@decpm.in",
  grievanceEmail: "grievance@decpm.in",
  phone: "+91 98220 10001",
  hours: "Monday to Saturday, 10:00 to 18:00 IST",
  jurisdiction: "Kolhapur, Maharashtra, India",
  lastUpdated: "2 December 2026",
};

export type LegalSlug =
  | "privacy-policy"
  | "terms-conditions"
  | "refund-cancellation"
  | "delivery-policy"
  | "contact-grievance";

export const LEGAL_SLUGS: LegalSlug[] = [
  "privacy-policy",
  "terms-conditions",
  "refund-cancellation",
  "delivery-policy",
  "contact-grievance",
];

export function isLegalSlug(s: string): s is LegalSlug {
  return (LEGAL_SLUGS as string[]).includes(s);
}

export const LEGAL_TITLES: Record<LegalSlug, string> = {
  "privacy-policy": "Privacy Policy",
  "terms-conditions": "Terms & Conditions",
  "refund-cancellation": "Refund & Cancellation Policy",
  "delivery-policy": "Delivery Policy",
  "contact-grievance": "Contact Us & Grievance Officer",
};
