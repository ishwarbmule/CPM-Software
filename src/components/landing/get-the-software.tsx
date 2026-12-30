import Link from "next/link";
import { ArrowRight, Cloud, Infinity as InfinityIcon, KeyRound, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Landing section: the three saleable editions of DE-CPM with their sign-in
 * URLs. Shown right before the final CTA so buyers can go straight to the
 * edition they want (or the operator to the super admin panel).
 */
export function GetTheSoftware() {
  const cards = [
    {
      icon: Users,
      kicker: "Free",
      title: "Live Demo",
      body: "The full software loaded with three showcase firms and real numbers. Explore every section before you decide.",
      points: ["Skyline Tower Rs 182 Cr and two more firms", "All 47 sections, all 9 role apps", "Nothing to install - sign in and look around"],
      cta: "Open the demo",
      href: "/login",
      accent: "text-emerald-600 dark:text-emerald-400",
      ring: "hover:border-emerald-500/40",
    },
    {
      icon: KeyRound,
      kicker: "Buy once, own forever",
      title: "One-Time License",
      body: "A perpetual license for your firm. Activate with your key, set up your company and run on your own server.",
      points: ["License key DECPM-XXXX-XXXX-XXXX", "Clean database - your firm, your data", "One activation per key, activated by you"],
      cta: "Activate or sign in",
      href: "/real/one-time/login",
      accent: "text-amber-600 dark:text-amber-400",
      ring: "hover:border-amber-500/40",
    },
    {
      icon: Cloud,
      kicker: "Subscription",
      title: "DE-CPM Cloud",
      body: "Pay monthly, we run it. Firms are provisioned by our team and gated on subscription status - trial, active, suspended.",
      points: ["Basic / Pro / Enterprise plans", "14-day trial on every new tenant", "Your own admin login, billed access"],
      cta: "Tenant sign in",
      href: "/real/saas/login",
      accent: "text-emerald-600 dark:text-emerald-400",
      ring: "hover:border-emerald-500/40",
    },
  ];

  return (
    <section aria-labelledby="get-the-software-heading" className="border-t border-border">
      <div className="mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:py-24">
        <div className="max-w-[62ch]">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">Get the software</p>
          <h2 id="get-the-software-heading" className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
            One system. Three ways to run it.
          </h2>
          <p className="mt-4 text-muted-foreground">
            Explore it free, buy it once, or rent it monthly. Each edition runs on its own
            clean database - demo data never mixes with a paying firm&apos;s data.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {cards.map((c) => (
            <div
              key={c.title}
              className={`flex flex-col rounded-2xl border border-border bg-card p-6 transition-colors ${c.ring}`}
            >
              <div className="flex items-center justify-between">
                <c.icon className={`h-6 w-6 ${c.accent}`} aria-hidden="true" />
                <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
                  {c.kicker}
                </span>
              </div>
              <h3 className="mt-4 text-xl font-bold tracking-tight">{c.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{c.body}</p>
              <ul className="mt-4 space-y-2">
                {c.points.map((p) => (
                  <li key={p} className="flex items-start gap-2 text-sm text-foreground/90">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex-1" />
              <Button asChild className="w-full gap-2">
                <Link href={c.href}>
                  {c.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ))}
        </div>

        <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <InfinityIcon className="h-4 w-4" aria-hidden="true" />
          Operating DE-CPM Cloud? The tenant provisioning console lives at{" "}
          <Link href="/real/saas/super" className="font-medium text-foreground underline-offset-4 hover:underline">
            /real/saas/super
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
