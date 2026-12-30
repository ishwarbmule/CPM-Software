"use client";

import SaasLogin from "@/components/real/saas-login";

/**
 * SaaS edition - /real/saas/login
 *
 * DE-CPM Cloud sign-in for tenant firm users. Subscription-related failures
 * (expired, suspended, revoked, none) map to friendly recovery copy.
 */
export default function SaasLoginPage() {
  return <SaasLogin />;
}
