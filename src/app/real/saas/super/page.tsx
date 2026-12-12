"use client";

import SuperAdminPanel from "@/components/real/super-admin";

/**
 * SaaS edition - /real/saas/super
 *
 * DE-CPM Cloud operator console. Session gate first, then the full-height
 * dashboard: tenant stats, subscription lifecycle actions per firm and
 * new-tenant provisioning.
 */
export default function SaasSuperPage() {
  return <SuperAdminPanel />;
}
