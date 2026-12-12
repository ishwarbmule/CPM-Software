"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/app/brand";
import { AppShowcase } from "@/components/landing/app-showcase";
import { GetTheSoftware } from "@/components/landing/get-the-software";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  Check,
  ClipboardCheck,
  FileText,
  Gauge,
  HardHat,
  IndianRupee,
  Languages,
  LayoutDashboard,
  LineChart,
  Lock,
  MapPin,
  NotebookPen,
  Receipt,
  ShieldCheck,
  Truck,
  Users,
  Copy,
  Workflow,
  Megaphone,
  Code2,
  Palette,
  Bot,
} from "lucide-react";

// ---------------------------------------------------------------------------
// DE-CPM production landing page. The app workspace lives at /app, sign-in at
// /login and every team also has its own focused URL (/login/admin, /login/
// vendor, /login/site-engineer, ...). Screenshots in /public/screenshots are
// captured from the running software.
// ---------------------------------------------------------------------------

const SCREENSHOTS = {
  hub: "/screenshots/hub.jpg",
  dashboard: "/screenshots/dashboard.jpg",
  materialFlow: "/screenshots/material-flow.jpg",
  approvals: "/screenshots/approvals.jpg",
  vendor: "/screenshots/vendor-app.jpg",
  engineer: "/screenshots/engineer.jpg",
  admin: "/screenshots/admin-panel.jpg",
  analyst: "/screenshots/analyst.jpg",
  mirror: "/screenshots/mirror-non-gst.jpg",
};

function Screenshot({
  src,
  alt,
  priority = false,
  className = "",
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-border bg-card shadow-[0_18px_50px_-20px_rgba(2,6,23,0.35)] ${className}`}
    >
      <div className="flex items-center gap-1.5 border-b border-border bg-muted/70 px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
        <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
        <span className="ml-2 text-[11px] text-muted-foreground truncate">DE-CPM</span>
      </div>
      <Image
        src={src}
        alt={alt}
        width={1600}
        height={900}
        priority={priority}
        className="h-auto w-full"
      />
    </div>
  );
}

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

const PORTALS: Array<{ href: string; icon: React.ElementType; title: string; desc: string }> = [
  { href: "/login/admin", icon: LayoutDashboard, title: "Admin Panel", desc: "Owner's control room: team accounts, vendors, firm details." },
  { href: "/login/analyst", icon: LineChart, title: "Reports & Analysis", desc: "Read-only money analysis: billing, outstanding, P&L trends." },
  { href: "/login/vendor", icon: Truck, title: "Vendor Partner App", desc: "Delivery requests, dispatch with photos, invoices." },
  { href: "/login/site-engineer", icon: HardHat, title: "Site Engineer", desc: "Tasks, hazri, progress photos, material receipts." },
  { href: "/login/manager", icon: ClipboardCheck, title: "Project Manager", desc: "Workbench, approvals and procurement follow-up." },
  { href: "/login/supervisor", icon: Users, title: "Supervisor", desc: "Daily execution: labor, tasks, site photos." },
  { href: "/login/operator", icon: Gauge, title: "Machine Operator", desc: "Machine logbook: hours, diesel, idle time." },
  { href: "/login/finance", icon: IndianRupee, title: "Finance / Accounts", desc: "Billing, invoices, ledger, payments, tax." },
  { href: "/login/auditor", icon: ShieldCheck, title: "Auditor", desc: "Full read access. Nothing editable, ever." },
];

const FLOW_STAGES: Array<{ icon: React.ElementType; title: string; desc: string }> = [
  { icon: NotebookPen, title: "Request", desc: "Site raises a quantity-only material request, no prices anywhere." },
  { icon: BadgeCheck, title: "Approve", desc: "CEO or Manager approves and routes it to the vendor's own app." },
  { icon: Truck, title: "Dispatch", desc: "Vendor accepts and dispatches: vehicle, driver and material photos." },
  { icon: ClipboardCheck, title: "Gate & Receipt", desc: "Gate log, weighbridge and verified site receipt with unload photos." },
  { icon: FileText, title: "GRN & Invoice", desc: "3-way PO-GRN-invoice matching with shortage handling." },
  { icon: Banknote, title: "Ledger", desc: "Close posts the GRN and expense straight into the ledger." },
];

const FEATURES: Array<{ icon: React.ElementType; title: string; desc: string; big?: boolean }> = [
  {
    icon: Workflow,
    title: "Material flow that closes its own loops",
    desc: "From a supervisor's request to a posted ledger entry, every hand-off is tracked, photographed and approved. Shortages are flagged at the gate, not at the audit.",
    big: true,
  },
  { icon: Users, title: "Labor hazri", desc: "Mistri-wise attendance with wage and summary reports for every pay cycle." },
  { icon: Gauge, title: "Machinery logbook", desc: "Hours run, diesel issued, idle time and cost per machine per site." },
  { icon: Receipt, title: "Site petty cash", desc: "Vouchers, refill approvals and daily site spending under watch." },
  { icon: ClipboardCheck, title: "Approvals queue", desc: "One queue for material, cash refills, gate passes and delegations." },
  { icon: IndianRupee, title: "GST-ready billing", desc: "RA bills in GST format, ITC register, TDS and tax calendar built in." },
  { icon: Copy, title: "GST to Non-GST mirror", desc: "Projects created in the GST firm appear automatically in the non-GST firm, minus every rupee and GST field." },
  { icon: MapPin, title: "Sites on the map", desc: "Geofenced sites, photos pinned to progress entries, proof on every task." },
];

const FAQS: Array<{ q: string; a: string }> = [
  {
    q: "Is the demo real software or a mock-up?",
    a: "It is the full production software with seeded demo data. Sign in as ishwar / 1234 to run the CEO console, sharma / 1234 inside the Vendor App, and ishwar2 / 0987 to see the non-GST firm with mirrored projects. Everything you can click in the demo, your firm gets.",
  },
  {
    q: "How does the GST to non-GST project mirror work?",
    a: "Create a project in your GST firm and it automatically appears in your linked non-GST firm: same details, tasks and material requests, updated live. Contract values, client GSTIN and PAN are stripped on the mirrored copy, and it is read-only there. Projects made in the non-GST firm never flow back into the GST firm.",
  },
  {
    q: "Which GST compliance features are included?",
    a: "RA bills in GST format, GSTR filing view, ITC register, TDS register, tax calendar, client receipts with TDS certificates and vendor invoice matching. Finance gets everything needed to hand clean books to your CA.",
  },
  {
    q: "Does it work in Marathi and Hindi?",
    a: "Yes. The whole interface switches between English, Marathi and Hindi from the language selector in the top bar of every panel, including vendor and field apps.",
  },
  {
    q: "Where is our data stored and how safe is it?",
    a: "On managed cloud Postgres with encrypted connections, media on Cloudinary with signed uploads. Firm data is fully isolated: one firm can never see another firm's projects, vendors or money. Read the Privacy Policy for the full detail.",
  },
  {
    q: "How does the subscription billing cycle work?",
    a: "DE-CPM runs on subscription billing blocks (6-month or 12-month) with a GST invoice for every cycle, or a one-time lifetime licence. Write to ishwar@domainexpansion.in or use the Contact section above for a quote for your firm - renewal reminders go out 15 days before each block ends.",
  },
  {
    q: "Can my vendors and site staff use it without training?",
    a: "That is the point of the separate apps. Vendors only ever see delivery requests, their own dispatches and invoices. Site engineers see tasks, hazri and materials, never prices. Each portal is a single-screen app designed for a phone in a dusty pocket.",
  },
  {
    q: "What support do we get after buying?",
    a: "Onboarding, data setup assistance and WhatsApp support during business hours are included for the first year. Annual support contracts are available after that.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      {/* ---------------------------------------------------------- NAV */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark className="h-9 w-9" />
            <span className="leading-tight">
              <span className="block font-semibold tracking-tight">DE-CPM</span>
              <span className="block text-[11px] text-muted-foreground">Construction Project Management</span>
            </span>
          </Link>
          <nav aria-label="Main" className="ml-auto hidden items-center gap-1 md:flex">
            {[
              ["Features", "#features"],
              ["Material flow", "#flow"],
              ["Team apps", "#apps"],
              ["Every team", "#portals"],
              ["Contact", "#contact"],
              ["FAQ", "#faq"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                {label}
              </a>
            ))}
          </nav>
          <div className="ml-auto md:ml-0 flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild size="sm" className="bg-blue-950 hover:bg-blue-900 text-white gap-1.5">
              <Link href="/login">
                Open Live Demo <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ---------------------------------------------------------- HERO */}
        <section className="relative overflow-hidden border-b border-border">
          <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[5fr_6fr] lg:py-20">
            <div>
              <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
                Built for Indian construction firms
              </p>
              <h1 className="mt-3 text-4xl font-bold leading-[1.08] tracking-tighter sm:text-5xl lg:text-[3.1rem]">
                The site. The ledger. The file. One system.
              </h1>
              <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-muted-foreground">
                From labor hazri to GST filing: 42 modules, 9 role-specific apps and a
                6-stage material flow that closes its own loops.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-12 bg-blue-950 px-6 hover:bg-blue-900 text-white gap-2">
                  <Link href="/login">
                    Open the Live Demo <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-6">
                  <a href="#contact">Contact us</a>
                </Button>
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                Demo logins included. No installation, works on phone and desktop.
              </p>
            </div>
            <Reveal className="min-w-0">
              <Screenshot src={SCREENSHOTS.dashboard} alt="DE-CPM project dashboard for Skyline Tower showing progress, cash position and approvals" priority className="min-w-0" />
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------- STATS */}
        <section className="border-b border-border bg-muted/40">
          <div className="mx-auto grid max-w-[1400px] grid-cols-2 gap-px px-4 sm:px-6 md:grid-cols-4">
            {[
              ["42", "modules on day one"],
              ["9", "separate team logins"],
              ["6", "stage material flow"],
              ["3", "languages: EN, मराठी, हिंदी"],
            ].map(([num, label]) => (
              <div key={label} className="py-8 text-center md:py-10">
                <p className="text-3xl font-bold tracking-tight text-blue-950 dark:text-blue-200 sm:text-4xl">{num}</p>
                <p className="mt-1 text-sm text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------------------------------------------------------- FEATURES (bento) */}
        <section id="features" className="border-b border-border">
          <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24">
            <h2 className="max-w-[30ch] text-3xl font-bold tracking-tighter sm:text-4xl">
              Built for how Indian sites actually run
            </h2>
            <p className="mt-3 max-w-[65ch] text-muted-foreground">
              Not a generic project board. Every module below exists because a
              contractor needed it on site, in the ledger or in front of an auditor.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => {
                const Icon = f.icon;
                return (
                  <Reveal key={f.title} delay={Math.min(i * 0.05, 0.3)} className={f.big ? "sm:col-span-2" : ""}>
                    <div
                      className={`h-full rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md ${
                        f.big ? "bg-blue-950 text-white border-blue-950" : ""
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${f.big ? "text-blue-200" : "text-blue-800 dark:text-blue-300"}`} />
                      <h3 className={`mt-3 font-semibold ${f.big ? "text-white" : ""}`}>{f.title}</h3>
                      <p className={`mt-1.5 text-sm leading-relaxed ${f.big ? "text-blue-100/90" : "text-muted-foreground"}`}>
                        {f.desc}
                      </p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- MATERIAL FLOW */}
        <section id="flow" className="border-b border-border bg-muted/40">
          <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24">
            <div className="flex flex-col gap-2">
              <h2 className="max-w-[32ch] text-3xl font-bold tracking-tighter sm:text-4xl">
                One material request, tracked through six hands
              </h2>
              <p className="max-w-[70ch] text-muted-foreground">
                The same request looks different to each team. The site raises it, the
                owner approves it, the vendor dispatches it, the gate logs it, the store
                receives it and the ledger closes it.
              </p>
            </div>
            <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FLOW_STAGES.map((s, i) => {
                const Icon = s.icon;
                return (
                  <Reveal key={s.title} delay={Math.min(i * 0.05, 0.25)}>
                    <li className="relative h-full rounded-xl border border-border bg-card p-6">
                      <span className="absolute right-5 top-5 text-4xl font-bold tracking-tighter text-muted-foreground/15">
                        {i + 1}
                      </span>
                      <Icon className="h-5 w-5 text-blue-800 dark:text-blue-300" />
                      <h3 className="mt-3 font-semibold">{s.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
                    </li>
                  </Reveal>
                );
              })}
            </ol>
            <Reveal className="mt-8" delay={0.1}>
              <Screenshot src={SCREENSHOTS.vendor} alt="Vendor Partner App showing a new delivery request from Skyline Tower with accept and dispatch actions" />
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------- PRODUCT TOUR (2 rows max, then full-width) */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-[1400px] space-y-20 px-4 py-16 sm:px-6 lg:py-24">
            <Reveal>
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <Screenshot src={SCREENSHOTS.dashboard} alt="CEO dashboard with cash position, approvals and open material requests" />
                <div>
                  <h2 className="text-2xl font-bold tracking-tighter sm:text-3xl">The owner sees money before it moves</h2>
                  <p className="mt-3 text-muted-foreground leading-relaxed">
                    Health flags per project, cash position, approval backlog and every
                    open material request on one screen. Approve a request and it lands
                    in the vendor's app with a notification, instantly.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {[
                      "Project health: GOOD, WARNING or CRITICAL, computed from real spend",
                      "Pending approvals with full payload, comments and audit trail",
                      "Petty cash refills, gate passes and delegations in the same queue",
                    ].map((li) => (
                      <li key={li} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="text-muted-foreground">{li}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
            <Reveal>
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <div className="lg:order-2">
                  <Screenshot src={SCREENSHOTS.materialFlow} alt="Material Receipt and Issue register showing requests across all six statuses" />
                </div>
                <div className="lg:order-1">
                  <h2 className="text-2xl font-bold tracking-tighter sm:text-3xl">The material register tells the whole truth</h2>
                  <p className="mt-3 text-muted-foreground leading-relaxed">
                    Every request carries its full history: who raised it, who approved
                    it, which truck and driver brought it, photos at unload, shortage
                    flags and the GRN that closed it.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {[
                      "Vehicle, driver and invoice photos on every dispatch",
                      "Unload photos and verified quantities at receipt",
                      "Shortage reporting with close-and-post to the ledger",
                    ].map((li) => (
                      <li key={li} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="text-muted-foreground">{li}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
            <Reveal>
              <div className="grid items-center gap-10 lg:grid-cols-2">
                <Screenshot src={SCREENSHOTS.engineer} alt="Site Engineer app with tasks, attendance and material deliveries, without any pricing" />
                <div>
                  <h2 className="text-2xl font-bold tracking-tighter sm:text-3xl">Field apps that respect the hierarchy</h2>
                  <p className="mt-3 text-muted-foreground leading-relaxed">
                    Site engineers and supervisors see quantities, never prices. Machine
                    operators log hours and diesel. Every entry pushes up to the owner's
                    panel the moment it is saved.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-sm">
                    {[
                      "Task proof photos with verification by the manager",
                      "Hazri, gate register and machinery logs from the same pocket app",
                      "No pricing is ever rendered to blind roles, enforced server-side",
                    ].map((li) => (
                      <li key={li} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span className="text-muted-foreground">{li}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------- MIRROR */}
        <section id="mirror" className="border-b border-border bg-muted/40">
          <div className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[6fr_5fr] lg:py-24">
            <Reveal>
              <Screenshot src={SCREENSHOTS.mirror} alt="Non-GST firm hub showing Skyline Tower and other projects mirrored from the GST firm, marked view-only" />
            </Reveal>
            <Reveal>
              <Badge className="bg-blue-950 text-white hover:bg-blue-950">One-way sync</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tighter sm:text-4xl">
                GST firm and non-GST firm, always in step
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Create a project in your GST firm and it appears in the non-GST firm
                automatically: same client, dates, tasks and material requests, updated
                the moment anything changes.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {[
                  "Every monetary field is stripped: no contract value, no GSTIN, no PAN",
                  "Mirrored projects are read-only in the non-GST firm, clearly badged",
                  "Non-GST projects never flow back into the GST firm, by rule",
                ].map((li) => (
                  <li key={li} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-muted-foreground">{li}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------- PORTALS */}
        <section id="portals" className="border-b border-border">
          <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24">
            <h2 className="max-w-[34ch] text-3xl font-bold tracking-tighter sm:text-4xl">
              Nine teams, nine apps, nine separate logins
            </h2>
            <p className="mt-3 max-w-[70ch] text-muted-foreground">
              Each team signs in at its own URL and sees exactly its own work, nothing
              else. Passwords choose the firm, roles choose the screen.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {PORTALS.map((p) => {
                const Icon = p.icon;
                return (
                  <a
                    key={p.href}
                    href={p.href}
                    className="group flex items-start gap-3.5 rounded-xl border border-border bg-card p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-950/5 dark:bg-blue-900/30">
                      <Icon className="h-5 w-5 text-blue-800 dark:text-blue-300" />
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 font-semibold">
                        {p.title}
                        <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-800" />
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{p.desc}</span>
                      <code className="mt-2 block text-[11px] text-muted-foreground/70">{p.href}</code>
                    </span>
                  </a>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-5">
              <Languages className="h-5 w-5 text-blue-800 dark:text-blue-300" />
              <p className="text-sm text-muted-foreground">
                Every panel, including vendor and field apps, switches between{" "}
                <span className="font-semibold text-foreground">English, Marathi and Hindi</span> from the
                top bar. Nothing to configure.
              </p>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- TEAM APPS (mobile mockups) */}
        <AppShowcase />

        {/* ---------------------------------------------------------- CONTACT & THE AGENCY BEHIND */}
        <section id="contact" className="border-b border-border">
          <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24">
            <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
              {/* Contact us */}
              <div>
                <p className="text-sm font-semibold uppercase tracking-widest text-blue-800 dark:text-blue-300">Contact us</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
                  Talk to the team that built it
                </h2>
                <p className="mt-4 max-w-[60ch] text-muted-foreground">
                  DE-CPM is built and supported by Domain Expansion. Call or write
                  directly to the founder - no ticket queues, no account managers.
                </p>

                <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
                  <div className="border-b border-border bg-blue-950 px-6 py-5 text-white">
                    <p className="text-xs uppercase tracking-[0.14em] text-white/60">Name of agency</p>
                    <p className="mt-1 text-xl font-bold tracking-tight">Domain Expansion</p>
                    <p className="mt-0.5 text-xs text-white/70">Digital marketing, development, design &amp; AI - Kolhapur, Maharashtra</p>
                  </div>
                  <dl className="divide-y divide-border text-sm">
                    {[
                      { label: "Founder & CEO", value: "Ishwar Mule" },
                      { label: "GSTIN", value: "27DSRPM4459M1ZQ" },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-4 px-6 py-3.5">
                        <dt className="text-muted-foreground">{row.label}</dt>
                        <dd className="font-medium text-foreground">{row.value}</dd>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                      <dt className="text-muted-foreground">Contact number</dt>
                      <dd className="font-medium">
                        <a href="tel:+919529433664" className="text-blue-800 underline-offset-4 hover:underline dark:text-blue-300">+91 95294 33664</a>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                      <dt className="text-muted-foreground">Mail id</dt>
                      <dd className="font-medium">
                        <a href="mailto:ishwar@domainexpansion.in" className="text-blue-800 underline-offset-4 hover:underline dark:text-blue-300">ishwar@domainexpansion.in</a>
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-4 px-6 py-3.5">
                      <dt className="text-muted-foreground">Office hours</dt>
                      <dd className="font-medium text-foreground">Mon - Sat, 10:00 to 18:00 IST</dd>
                    </div>
                  </dl>
                  <div className="border-t border-border px-6 py-4">
                    <Button asChild className="w-full gap-2 bg-blue-950 text-white hover:bg-blue-900">
                      <a href="https://domainexpansion.in" target="_blank" rel="noopener noreferrer">
                        Visit domainexpansion.in <ArrowRight className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                </div>
              </div>

              {/* About Domain Expansion */}
              <div>
                <p className="text-sm font-semibold uppercase tracking-widest text-blue-800 dark:text-blue-300">The agency behind DE-CPM</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tighter sm:text-4xl">
                  Domain Expansion - Think Outside The Box
                </h2>
                <p className="mt-4 max-w-[60ch] text-muted-foreground">
                  Domain Expansion is India&apos;s growth-driven digital agency:
                  creative strategy, premium design, engineered software and
                  AI-powered automation for businesses across India and beyond.
                  DE-CPM is the agency&apos;s own construction-technology product,
                  built side by side with its client work - the same engineering
                  standards, applied to the site, the ledger and the file.
                </p>

                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  {[
                    { icon: Megaphone, title: "Marketing Expansion", desc: "SEO, performance ads and WhatsApp & email lifecycle systems that compound." },
                    { icon: Code2, title: "Development Expansion", desc: "Next.js web apps, e-commerce and API integrations - fast, conversion-ready builds." },
                    { icon: Palette, title: "Design Expansion", desc: "UI/UX product design, ad creative systems and brand guidelines." },
                    { icon: Bot, title: "AI Expansion", desc: "LLM features, RAG chatbots and n8n/Make automations that cut operating costs." },
                  ].map((p) => (
                    <div key={p.title} className="rounded-xl border border-border bg-card p-5">
                      <p.icon className="h-5 w-5 text-blue-800 dark:text-blue-300" />
                      <p className="mt-3 text-sm font-semibold text-foreground">{p.title}</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{p.desc}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 rounded-xl border border-border bg-muted/40 px-5 py-4 text-[13px] leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">Founder-led quality:</span>{" "}
                  Ishwar Mule personally reviews and code-approves every delivery -
                  the same hands that built DE-CPM. Remote-first, outcome-driven,
                  100% accountable.
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                  <a href="https://domainexpansion.in" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium text-blue-800 underline-offset-4 hover:underline dark:text-blue-300">
                    domainexpansion.in <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                  <Link href="/legal/contact-grievance" className="inline-flex items-center gap-1.5 font-medium text-blue-800 underline-offset-4 hover:underline dark:text-blue-300">
                    Contact &amp; grievance details <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- FAQ */}
        <section id="faq" className="border-b border-border bg-muted/40">
          <div className="mx-auto max-w-[900px] px-4 py-16 sm:px-6 lg:py-24">
            <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl">Frequently asked questions</h2>
            <Accordion type="single" collapsible className="mt-8">
              {FAQS.map((f, i) => (
                <AccordionItem key={f.q} value={`q${i}`}>
                  <AccordionTrigger className="text-left font-semibold">{f.q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground leading-relaxed">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        {/* ---------------------------------------------------------- GET THE SOFTWARE */}
        <GetTheSoftware />

        {/* ---------------------------------------------------------- FINAL CTA */}
        <section>
          <div className="mx-auto max-w-[1400px] px-4 py-20 sm:px-6 lg:py-28">
            <div className="rounded-2xl bg-blue-950 px-6 py-14 text-center text-white sm:px-12">
              <h2 className="mx-auto max-w-[26ch] text-3xl font-bold tracking-tighter sm:text-4xl">
                Walk the site the way your team already does
              </h2>
              <p className="mx-auto mt-4 max-w-[60ch] text-blue-100/90">
                Sign into the live demo and run a full material request from the
                supervisor's phone to the ledger, in every language.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button asChild size="lg" className="h-12 bg-white px-6 text-blue-950 hover:bg-blue-50 gap-2">
                  <Link href="/login">
                    Open the Live Demo <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 border-white/30 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white">
                  <Link href="/legal/contact-grievance">Talk to us</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ---------------------------------------------------------- FOOTER (sticky-bottom safe: mt-auto on wrapper) */}
      <footer className="mt-auto border-t border-border bg-muted/40 pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
          <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-9 w-9" />
                <span className="font-semibold tracking-tight">DE-CPM</span>
              </div>
              <p className="mt-4 max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
                Construction project management for Indian firms: the site, the ledger
                and the file in one system. A product of Domain Expansion - made in
                Kolhapur, Maharashtra.
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                <Building2 className="h-4 w-4" /> Domain Expansion · Kolhapur, Maharashtra · GSTIN 27DSRPM4459M1ZQ
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <a href="tel:+919529433664" className="hover:text-foreground">+91 95294 33664</a>
                <a href="mailto:ishwar@domainexpansion.in" className="hover:text-foreground">ishwar@domainexpansion.in</a>
                <a href="https://domainexpansion.in" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">domainexpansion.in</a>
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold">Product</p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li><a href="#features" className="hover:text-foreground">Features</a></li>
                <li><a href="#contact" className="hover:text-foreground">Contact us</a></li>
                <li><Link href="/login" className="hover:text-foreground">Sign in</Link></li>
                <li><Link href="/login/vendor" className="hover:text-foreground">Vendor App</Link></li>
                <li><Link href="/real/one-time/login" className="hover:text-foreground">One-Time License</Link></li>
                <li><Link href="/real/saas/login" className="hover:text-foreground">DE-CPM Cloud</Link></li>
                <li><Link href="/real/saas/super" className="hover:text-foreground">Cloud Super Admin</Link></li>
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold">Legal</p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li><Link href="/legal/privacy-policy" className="hover:text-foreground">Privacy Policy</Link></li>
                <li><Link href="/legal/terms-conditions" className="hover:text-foreground">Terms &amp; Conditions</Link></li>
                <li><Link href="/legal/refund-cancellation" className="hover:text-foreground">Refund &amp; Cancellation</Link></li>
                <li><Link href="/legal/delivery-policy" className="hover:text-foreground">Delivery Policy</Link></li>
                <li><Link href="/legal/contact-grievance" className="hover:text-foreground">Contact &amp; Grievance Officer</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Domain Expansion. All rights reserved. DE-CPM is a Domain Expansion product.</p>
            <p className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" /> Data on encrypted cloud Postgres, media on signed Cloudinary delivery
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
