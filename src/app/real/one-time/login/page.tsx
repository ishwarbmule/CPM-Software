"use client";

import OneTimeLogin from "@/components/real/one-time-login";

/**
 * One-time license edition - /real/one-time/login
 *
 * Sign-in screen for buyers of a perpetual DE-CPM copy. The underlying
 * component first checks license activation status, then renders either the
 * activation call-to-action or the username/password form.
 */
export default function OneTimeLoginPage() {
  return <OneTimeLogin />;
}
