"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Battery,
  Bell,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Fuel,
  Gauge,
  HardHat,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  OctagonAlert,
  Package,
  Pause,
  Signal,
  Truck,
  Users,
  Wallet,
  Wifi,
} from "lucide-react";

// ---------------------------------------------------------------------------
// "See every team's app" showcase. Each phone below is a faithful, hand-built
// replica of the real app the team uses - same layout, same colors, same
// actions as the live demo (vendor console, manager view, site engineer view
// and the machine operator app).
// ---------------------------------------------------------------------------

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
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Physical phone: bezel, status bar, notch, screen. */
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto w-[272px] rounded-[2.6rem] bg-stone-900 p-[9px] shadow-[0_24px_60px_-24px_rgba(2,6,23,0.55)] ring-1 ring-black/40">
      {/* side buttons */}
      <div className="absolute -left-[2.5px] top-24 h-10 w-[3px] rounded-full bg-stone-700" />
      <div className="absolute -left-[2.5px] top-40 h-14 w-[3px] rounded-full bg-stone-700" />
      <div className="absolute -right-[2.5px] top-32 h-16 w-[3px] rounded-full bg-stone-700" />
      <div className="relative overflow-hidden rounded-[2.1rem] bg-background">
        {/* status bar */}
        <div className="relative flex items-center justify-between bg-card px-5 pt-2.5 pb-1">
          <span className="text-[10px] font-semibold text-foreground">9:41</span>
          {/* notch */}
          <span className="absolute left-1/2 top-1.5 h-[16px] w-[74px] -translate-x-1/2 rounded-full bg-stone-900" />
          <span className="flex items-center gap-1 text-foreground">
            <Signal className="h-2.5 w-2.5" />
            <Wifi className="h-2.5 w-2.5" />
            <Battery className="h-3 w-3" />
          </span>
        </div>
        <div className="h-[520px] overflow-hidden bg-background">{children}</div>
      </div>
    </div>
  );
}

function SectionLabel({ icon, children, count }: { icon: React.ReactNode; children: string; count?: string }) {
  return (
    <h4 className="mb-1.5 flex items-center gap-1 text-[8.5px] font-semibold tracking-wide text-muted-foreground uppercase">
      {icon}
      {children}
      {count ? ` (${count})` : ""}
    </h4>
  );
}

function Urgency({ tone, children }: { tone: "critical" | "urgent" | "muted"; children: string }) {
  const cls =
    tone === "critical"
      ? "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30"
      : tone === "urgent"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
        : "bg-muted text-muted-foreground border border-border";
  return <span className={`rounded-full px-1.5 py-0.5 text-[8.5px] font-medium whitespace-nowrap ${cls}`}>{children}</span>;
}

function TransitChip({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[8.5px] font-medium whitespace-nowrap text-violet-700 dark:text-violet-300 border border-violet-500/30">
      {children}
    </span>
  );
}

// ------------------------------------------------------------- vendor screen

function VendorScreen() {
  return (
    <div className="px-3 py-2.5 space-y-3">
      {/* header */}
      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <img src="/logo-mark.svg" alt="" className="h-6 w-6 shrink-0" draggable={false} />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[11px] font-semibold text-foreground">Sharma Traders</p>
            <p className="text-[8px] text-muted-foreground">Vendor Partner App</p>
          </div>
        </div>
        <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md hover:bg-muted">
          <Bell className="h-3 w-3 text-foreground" />
          <span className="absolute -top-0.5 -right-0.5 flex h-3 min-w-3 items-center justify-center rounded-full bg-red-500 px-0.5 text-[7px] font-semibold text-white">
            2
          </span>
        </div>
      </div>

      {/* new delivery requests */}
      <div>
        <SectionLabel icon={<Truck className="h-2.5 w-2.5" />} count="1">
          New delivery requests
        </SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5">
          <div className="flex items-start justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold text-foreground leading-tight">
              Cement (OPC 53) &mdash; <span className="tabular-nums">200 bag</span>
            </p>
            <Urgency tone="urgent">URGENT</Urgency>
          </div>
          <p className="flex flex-wrap items-center gap-x-1 text-[8.5px] text-muted-foreground">
            <MapPin className="h-2 w-2" /> Skyline Tower &bull; Ring Road, Kolhapur
          </p>
          <p className="flex flex-wrap items-center gap-x-1 text-[8.5px] text-muted-foreground">
            <Clock className="h-2 w-2" /> Needed by 18 Dec &bull; Asked by Rajesh Patil
          </p>
          <button className="flex w-full items-center justify-center gap-1 rounded-md bg-emerald-700 py-1.5 text-[10px] font-semibold text-white">
            <CheckCircle2 className="h-2.5 w-2.5" /> Accept request
          </button>
        </div>
      </div>

      {/* on the way */}
      <div>
        <SectionLabel icon={<Package className="h-2.5 w-2.5" />} count="1">
          On the way
        </SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold text-foreground leading-tight">
              TMT Steel 12 mm &mdash; <span className="tabular-nums">12 MT</span>
            </p>
            <TransitChip>IN TRANSIT</TransitChip>
          </div>
          <p className="text-[8.5px] text-muted-foreground">Skyline Tower</p>
          <div className="space-y-0.5 text-[8.5px] text-muted-foreground">
            <p>Driver Salim Shaikh &bull; 98 22 45 1178</p>
            <p className="tabular-nums">Vehicle MH-12 AB 4455 &bull; ETA reaching site by 4 PM</p>
          </div>
          <p className="flex items-center gap-1 text-[8.5px] text-violet-700 dark:text-violet-300">
            <Truck className="h-2 w-2" /> Waiting for site confirmation
          </p>
        </div>
      </div>

      {/* delivery history */}
      <div>
        <SectionLabel icon={<ClipboardCheck className="h-2.5 w-2.5" />} count="3">
          Delivery history
        </SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold text-foreground leading-tight">
              River Sand &mdash; <span className="tabular-nums">90 brass</span>
            </p>
            <span className="rounded-full bg-emerald-800 px-1.5 py-0.5 text-[8.5px] font-medium text-emerald-50">CLOSED</span>
          </div>
          <p className="text-[8.5px] text-muted-foreground">Skyline Tower</p>
          <p className="flex items-center gap-1 text-[8.5px] text-muted-foreground">
            <CheckCircle2 className="h-2 w-2 text-emerald-600" /> Received by site team &mdash; 90 brass
          </p>
          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-800 px-1.5 py-0.5 text-[8px] font-medium text-emerald-50">
            Posted to accounts
          </span>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ manager screen

function ManagerScreen() {
  return (
    <div className="px-3 py-2.5 space-y-3">
      {/* attendance */}
      <div className="rounded-lg border border-border bg-card p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="leading-tight">
            <p className="text-[10.5px] font-medium text-foreground">Your attendance, Rajesh</p>
            <p className="text-[8.5px] text-muted-foreground">Checked in 09:12 (SITE)</p>
          </div>
          <span className="rounded-md border border-border px-2 py-1 text-[9px] font-medium text-foreground">Check out</span>
        </div>
      </div>

      {/* team tasks */}
      <div>
        <SectionLabel icon={<ClipboardList className="h-2.5 w-2.5" />}>Team tasks</SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px]">
            <span className="text-foreground"><span className="font-bold tabular-nums">7</span> open</span>
            <span className="text-amber-700 dark:text-amber-300"><span className="font-bold tabular-nums">2</span> urgent</span>
            <span className="text-sky-700 dark:text-sky-300"><span className="font-bold tabular-nums">3</span> in progress</span>
            <span className="text-red-700 dark:text-red-300"><span className="font-bold tabular-nums">1</span> overdue</span>
          </div>
          <div className="mt-1.5 border-t border-border/60 pt-1.5">
            <p className="truncate text-[10px] font-medium text-foreground">Pour concrete for slab B - Tower A</p>
            <p className="text-[8.5px] text-muted-foreground">Whole team &bull; due 18 Dec &bull; by Rajesh Patil</p>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-[8.5px] font-medium text-amber-700 dark:text-amber-300 uppercase">HIGH</span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5 text-[8.5px] text-muted-foreground">
              <Megaphone className="h-2 w-2" /> New task
            </span>
          </div>
        </div>
      </div>

      {/* projects */}
      <div>
        <SectionLabel icon={<HardHat className="h-2.5 w-2.5" />}>Assigned projects</SectionLabel>
        <div className="space-y-1.5">
          <div className="rounded-lg border border-border bg-card p-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate text-[10.5px] font-semibold text-foreground">Skyline Tower</p>
              <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[8px] font-medium whitespace-nowrap text-sky-700 dark:text-sky-300 border border-sky-500/30">ACTIVE</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-[62%] rounded-full bg-blue-800" />
            </div>
            <p className="mt-1 text-[8.5px] text-muted-foreground">62% (12/19 milestones)</p>
          </div>
          <div className="rounded-lg border border-border bg-card p-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate text-[10.5px] font-semibold text-foreground">Riverfront Ring Road</p>
              <span className="rounded-full bg-sky-500/15 px-1.5 py-0.5 text-[8px] font-medium whitespace-nowrap text-sky-700 dark:text-sky-300 border border-sky-500/30">ACTIVE</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-[34%] rounded-full bg-blue-800" />
            </div>
            <p className="mt-1 text-[8.5px] text-muted-foreground">34% (5/14 milestones)</p>
          </div>
        </div>
      </div>

      {/* approvals */}
      <div>
        <SectionLabel icon={<ClipboardCheck className="h-2.5 w-2.5" />} count="2">
          Delegated approvals
        </SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5">
          <div className="flex items-start justify-between gap-1.5">
            <div className="leading-tight">
              <p className="text-[8.5px] font-medium text-blue-700 dark:text-blue-300 uppercase">Petty cash refill</p>
              <p className="text-[10px] font-medium text-foreground">Petty cash refill - Site B store</p>
              <p className="text-[8.5px] text-muted-foreground">Skyline Tower &bull; by Suresh Mane</p>
            </div>
            <p className="text-[11px] font-bold tabular-nums text-foreground">&#8377;25,000</p>
          </div>
          <div className="flex gap-1.5">
            <span className="flex-1 rounded-md bg-emerald-600 py-1 text-center text-[9px] font-semibold text-white">Approve</span>
            <span className="flex-1 rounded-md border border-red-500/30 px-2 py-1 text-center text-[9px] font-medium text-red-700 dark:text-red-300">Reject</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------- engineer screen

function EngineerScreen() {
  const actions = [
    { icon: <Package className="h-3.5 w-3.5" />, label: "Material request", sub: "Quantity only" },
    { icon: <Users className="h-3.5 w-3.5" />, label: "Labor attendance", sub: "Photo required" },
    { icon: <ImageIcon className="h-3.5 w-3.5" />, label: "Progress photos", sub: "Auto GPS" },
    { icon: <Wallet className="h-3.5 w-3.5" />, label: "Petty cash log", sub: "Category + amount" },
    { icon: <CheckCircle2 className="h-3.5 w-3.5" />, label: "Verification", sub: "Photo + data", badge: 1 },
  ];
  return (
    <div className="px-3 py-2.5 space-y-3">
      {/* tasks */}
      <div>
        <SectionLabel icon={<ClipboardList className="h-2.5 w-2.5" />} count="2">
          My tasks today
        </SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1.5">
          <div className="flex items-start justify-between gap-1.5">
            <div className="leading-tight">
              <p className="text-[10.5px] font-medium text-foreground">Pour concrete for slab B - Tower A</p>
              <p className="text-[8.5px] text-muted-foreground">Skyline Tower &bull; due 18 Dec, 04:00 PM</p>
            </div>
            <span className="text-[8.5px] font-semibold uppercase text-amber-700 dark:text-amber-300">HIGH</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex flex-1 items-center justify-center gap-1 rounded-md bg-blue-800 py-1 text-[9px] font-semibold text-white">
              <Camera className="h-2.5 w-2.5" /> Mark complete
            </span>
            <span className="rounded-md border border-border px-1.5 py-1 text-[8.5px] text-muted-foreground">+ proof photo</span>
          </div>
        </div>
      </div>

      {/* field actions */}
      <div>
        <SectionLabel icon={<HardHat className="h-2.5 w-2.5" />}>Field actions</SectionLabel>
        <div className="grid grid-cols-2 gap-1.5">
          {actions.map((a) => (
            <div key={a.label} className={`relative rounded-lg border border-border bg-card p-2 ${a.label === "Verification" ? "col-span-2" : ""}`}>
              <span className="text-blue-700 dark:text-blue-300">{a.icon}</span>
              <p className="mt-0.5 text-[9.5px] font-semibold text-foreground leading-tight">{a.label}</p>
              <p className="text-[7.5px] text-muted-foreground">{a.sub}</p>
              {a.badge ? (
                <span className="absolute top-1 right-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-1 text-[7.5px] font-semibold text-white">
                  {a.badge}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {/* deliveries incoming */}
      <div>
        <SectionLabel icon={<Truck className="h-2.5 w-2.5" />}>Incoming deliveries</SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5 space-y-1">
          <div className="flex items-start justify-between gap-1.5">
            <p className="text-[10.5px] font-semibold text-foreground leading-tight">
              TMT Steel 12 mm &mdash; <span className="tabular-nums">12 MT</span>
            </p>
            <TransitChip>IN TRANSIT</TransitChip>
          </div>
          <p className="text-[8.5px] text-muted-foreground">Sharma Traders &bull; MH-12 AB 4455 &bull; Driver Salim Shaikh</p>
        </div>
      </div>

      {/* GPS */}
      <p className="flex items-center gap-1 px-0.5 text-[8px] text-muted-foreground">
        <MapPin className="h-2 w-2" />
        Location sharing on: 16.7050, 74.2433 (attached to photos and attendance)
      </p>
    </div>
  );
}

// ----------------------------------------------------------- operator screen

function OperatorScreen() {
  return (
    <div className="px-3 py-2.5 space-y-3">
      {/* machine header */}
      <div className="rounded-lg bg-blue-950 p-2.5 text-white">
        <div className="flex items-start justify-between gap-2">
          <div className="leading-tight">
            <p className="text-[13px] font-bold">EXC-01</p>
            <p className="text-[8.5px] text-white/60">Excavator &bull; JCB 3DX</p>
          </div>
          <div className="text-right leading-tight">
            <p className="text-[8px] text-white/60">Operator</p>
            <p className="text-[10px] font-medium">Sanjay Kamble</p>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between rounded-md bg-white/10 px-2 py-1.5">
          <span className="text-[9.5px]">Running time</span>
          <span className="text-[11px] font-bold tabular-nums">06:42</span>
        </div>
      </div>

      {/* big shift buttons */}
      <button className="flex h-16 w-full flex-col items-center justify-center gap-0.5 rounded-lg bg-amber-500 text-[13px] font-bold text-white">
        <span className="flex items-center gap-1.5"><Pause className="h-4 w-4" /> PAUSE SHIFT</span>
        <span className="text-[8.5px] font-normal opacity-80">For break, fuel or a problem</span>
      </button>
      <button className="flex h-10 w-full flex-col items-center justify-center rounded-lg border border-red-500/40 text-[11px] font-bold text-red-700 dark:text-red-300">
        STOP SHIFT
      </button>

      {/* fuel / breakdown */}
      <div className="grid grid-cols-2 gap-2">
        <button className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg border border-border bg-card">
          <Fuel className="h-3.5 w-3.5 text-blue-700 dark:text-blue-300" />
          <span className="text-[9.5px] font-semibold text-foreground">Request fuel</span>
          <span className="text-[7.5px] text-muted-foreground">Sent for approval</span>
        </button>
        <button className="flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg border border-red-500/30 bg-card">
          <OctagonAlert className="h-3.5 w-3.5 text-red-700 dark:text-red-300" />
          <span className="text-[9.5px] font-semibold text-foreground">Report breakdown</span>
          <span className="text-[7.5px] text-muted-foreground">Timer pauses</span>
        </button>
      </div>

      {/* shift summary */}
      <div className="rounded-lg border border-border bg-card p-2.5">
        <p className="text-[10px] font-semibold text-foreground">Today&apos;s shift summary</p>
        <div className="mt-1 space-y-0.5 text-[9px]">
          <div className="flex justify-between text-muted-foreground"><span>Hours worked</span><span className="font-medium tabular-nums text-foreground">6.7 h</span></div>
          <div className="flex justify-between text-muted-foreground"><span>Expected diesel</span><span className="font-medium tabular-nums text-foreground">40.2 L</span></div>
          <div className="flex justify-between text-muted-foreground"><span>Diesel you logged</span><span className="font-medium tabular-nums text-foreground">39.5 L</span></div>
        </div>
      </div>

      {/* task from office */}
      <div>
        <SectionLabel icon={<ClipboardList className="h-2.5 w-2.5" />}>Task from site office</SectionLabel>
        <div className="rounded-lg border border-border bg-card p-2.5">
          <p className="text-[10px] font-medium text-foreground">Trenching for culvert line B</p>
          <p className="text-[8.5px] text-muted-foreground">Riverfront Ring Road &bull; due 19 Dec</p>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ section

const APPS: Array<{
  name: string;
  href: string;
  tagline: string;
  icon: React.ElementType;
  screen: React.ReactNode;
}> = [
  {
    name: "Vendor Partner App",
    href: "/login/vendor",
    tagline: "Accepts the request, dispatches with driver, vehicle and material photos, tracks the delivery till the site signs it off.",
    icon: Truck,
    screen: <VendorScreen />,
  },
  {
    name: "Manager App",
    href: "/login/manager",
    tagline: "Approvals with full context, team task broadcast, project progress and site attendance - from anywhere, not just the office desk.",
    icon: ClipboardCheck,
    screen: <ManagerScreen />,
  },
  {
    name: "Site Engineer App",
    href: "/login/site-engineer",
    tagline: "Tasks with proof photos, labor hazri, GPS-stamped progress, material requests and petty cash - quantities only, never prices.",
    icon: HardHat,
    screen: <EngineerScreen />,
  },
  {
    name: "Machine Operator App",
    href: "/login/operator",
    tagline: "One giant button to start the shift. Hours, pauses, diesel request and breakdowns are logged live and watched for variance.",
    icon: Gauge,
    screen: <OperatorScreen />,
  },
];

export function AppShowcase() {
  return (
    <section id="apps" className="border-b border-border bg-muted/40">
      <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-[72ch]">
          <h2 className="text-3xl font-bold tracking-tighter sm:text-4xl">
            See the apps your teams will actually hold
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every team signs into its own pocket-sized app, built for a dusty phone
            and a gloved hand. What you see below is what the live demo runs - same
            screens, same buttons, same data flowing to the owner&apos;s panel.
          </p>
        </div>

        <div className="mt-14 grid gap-x-6 gap-y-14 sm:grid-cols-2 xl:grid-cols-4">
          {APPS.map((app, i) => {
            const Icon = app.icon;
            return (
              <Reveal key={app.name} delay={Math.min(i * 0.08, 0.3)} className={i % 2 === 1 ? "xl:mt-10" : ""}>
                <div className="flex flex-col items-center">
                  <Phone>{app.screen}</Phone>
                  <div className="mt-7 max-w-[300px] text-center">
                    <p className="flex items-center justify-center gap-2 font-semibold">
                      <Icon className="h-4 w-4 text-blue-800 dark:text-blue-300" />
                      {app.name}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{app.tagline}</p>
                    <code className="mt-2.5 inline-block rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">
                      {app.href}
                    </code>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <p className="mx-auto mt-16 max-w-[80ch] text-center text-sm text-muted-foreground">
          Supervisors work in the Site Engineer app with the hazri controls
          unlocked. Finance, Auditor and Reports analysts get focused desktop
          consoles - nine team apps in total, each at its own sign-in URL.
        </p>
      </div>
    </section>
  );
}
