"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Bell,
  CalendarClock,
  Camera,
  Check,
  ClipboardCheck,
  FileText,
  Inbox,
  LogOut,
  MapPin,
  PackageCheck,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/app/theme-toggle";
import { BrandMark } from "@/components/app/brand";
import { BottomTabBar } from "@/components/app/bottom-tabs";
import { PortalManifest } from "@/components/app/pwa";
import { useT, LanguageSwitcher } from "@/lib/i18n";

// ============ Vendor partner API helper (cookie + bearer, same error shape as api()) ============

const VENDOR_TOKEN_KEY = "decpm_vendor_token";

export class VendorApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function vapi<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  let token: string | null = null;
  try {
    token = window.localStorage.getItem(VENDOR_TOKEN_KEY);
  } catch {
    /* storage unavailable - cookie flow still applies */
  }
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : null),
      ...(token ? { Authorization: `Bearer ${token}` } : null),
    },
  });
  const data = (await res.json().catch(() => null)) as T | { error?: { code?: string; message?: string } } | null;
  if (!res.ok) {
    const e = data as { error?: { code?: string; message?: string } } | null;
    throw new VendorApiError(e?.error?.code ?? "ERROR", e?.error?.message ?? "Request failed. Try again.");
  }
  return data as T;
}

async function vUpload(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await vapi<{ url: string }>("/api/uploads", { method: "POST", body: form });
  return res.url;
}

// ============ Types ============

export type VendorInfo = { id: string; name: string; category: string; phone: string | null };

type VDispatch = {
  driverName: string;
  driverPhone: string | null;
  vehicleNumber: string;
  fromLocation: string | null;
  etaNote: string | null;
  vehiclePhotos: string;
  materialPhotos: string;
  invoicePhotos: string;
  invoiceNumber: string | null;
  invoiceAmount: number | null;
  notes: string | null;
  dispatchedAt: string;
};

type VReceipt = {
  receivedQty: number | null;
  qtyOk: boolean;
  shortageNote: string | null;
  unloadPhotos: string;
  notes: string | null;
  receivedAt: string;
};

type VRequest = {
  id: string;
  materialName: string;
  qty: number;
  unit: string;
  urgency: string;
  status: string;
  neededBy: string | null;
  remark: string | null;
  createdAt: string;
  project: { name: string; code: string; siteAddress: string | null };
  requestedBy: { name: string };
  dispatch?: VDispatch | null;
  receipt?: VReceipt | null;
  receivedByName?: string | null;
};

type VNotification = {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
  linkSection: string | null;
  projectId: string | null;
};

function parsePhotos(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as string[]) : [];
  } catch {
    return [];
  }
}

function fmtWhen(d: string | null | undefined): string {
  if (!d) return "-";
  return new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function UrgencyBadge({ urgency }: { urgency: string }) {
  const cls =
    urgency === "CRITICAL"
      ? "bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30"
      : urgency === "URGENT"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
        : "bg-muted text-muted-foreground border border-border";
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{urgency}</span>;
}

function StatusChip({ status }: { status: string }) {
  const map: Record<string, string> = {
    SENT_TO_VENDOR: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    ACCEPTED_BY_VENDOR: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    IN_TRANSIT: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30",
    RECEIVED_AT_SITE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    CLOSED: "bg-emerald-800 text-emerald-50 border border-emerald-800",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${map[status] ?? "bg-muted text-muted-foreground border border-border"}`}>
      {status.replaceAll("_", " ")}
    </span>
  );
}

/** Multi-photo picker: uploads immediately, shows thumbnails with remove buttons. */
function PhotoPicker({
  label,
  required,
  urls,
  onChange,
  hint,
}: {
  label: string;
  required?: boolean;
  urls: string[];
  onChange: (urls: string[]) => void;
  hint?: string;
}) {
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const t = useT();

  async function pick(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading((n) => n + files.length);
    const added: string[] = [];
    for (const file of Array.from(files)) {
      try {
        added.push(await vUpload(file));
      } catch (e) {
        setError(e instanceof VendorApiError ? e.message : t("Could not upload a photo. Retry."));
      } finally {
        setUploading((n) => Math.max(0, n - 1));
      }
    }
    if (added.length) onChange([...urls, ...added]);
    if (ref.current) ref.current.value = "";
  }

  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required ? <span className="text-destructive"> *</span> : <span className="text-muted-foreground"> {t("(optional)")}</span>}
      </Label>
      <label
        className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground hover:bg-muted"
        aria-disabled={uploading > 0}
      >
        <Camera className="h-4 w-4" />
        {uploading > 0 ? `${t("Uploading")} ${uploading} ${uploading > 1 ? t("photos") : t("photo")}...` : t("Take / choose photos")}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={(e) => pick(e.target.files)}
        />
      </label>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {urls.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {urls.map((url) => (
            <div key={url} className="relative">
              <img src={url} alt={label} className="h-20 w-20 rounded-md object-cover border border-border" />
              <button
                type="button"
                aria-label={`Remove ${label} photo`}
                onClick={() => onChange(urls.filter((u) => u !== url))}
                className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Dispatch journey form for an ACCEPTED_BY_VENDOR request. */
function DispatchCard({ request, onDone }: { request: VRequest; onDone: () => void }) {
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [fromLocation, setFromLocation] = useState("");
  const [etaNote, setEtaNote] = useState("");
  const [vehiclePhotos, setVehiclePhotos] = useState<string[]>([]);
  const [materialPhotos, setMaterialPhotos] = useState<string[]>([]);
  const [invoicePhotos, setInvoicePhotos] = useState<string[]>([]);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  async function submit() {
    setError(null);
    if (driverName.trim().length < 2) return setError(t("Driver name is required"));
    if (vehicleNumber.trim().length < 3) return setError(t("Vehicle number is required"));
    if (vehiclePhotos.length === 0) return setError(t("At least one vehicle photo is required"));
    if (materialPhotos.length === 0) return setError(t("At least one material photo is required"));
    setBusy(true);
    try {
      await vapi(`/api/vendor-portal/requests/${request.id}/dispatch`, {
        method: "POST",
        body: JSON.stringify({
          driverName: driverName.trim(),
          ...(driverPhone.trim() ? { driverPhone: driverPhone.trim() } : {}),
          vehicleNumber: vehicleNumber.trim(),
          ...(fromLocation.trim() ? { fromLocation: fromLocation.trim() } : {}),
          ...(etaNote.trim() ? { etaNote: etaNote.trim() } : {}),
          vehiclePhotos,
          materialPhotos,
          ...(invoicePhotos.length ? { invoicePhotos } : {}),
          ...(invoiceNumber.trim() ? { invoiceNumber: invoiceNumber.trim() } : {}),
          ...(invoiceAmount.trim() && Number(invoiceAmount) >= 0 ? { invoiceAmount: Number(invoiceAmount) } : {}),
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      });
      toast.success(`${t("Journey started")}: ${request.materialName} ${t("heading to")} ${request.project.name}`);
      onDone();
    } catch (e) {
      setError(e instanceof VendorApiError ? e.message : t("Could not mark the dispatch. Retry."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {request.materialName} &mdash; <span className="tabular-nums">{request.qty} {request.unit}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {request.project.name}</span>
            <span>&bull;</span>
            <span>{t("Asked by")} {request.requestedBy.name}</span>
            {request.neededBy && (
              <>
                <span>&bull;</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" /> {t("by")} {new Date(request.neededBy).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}
                </span>
              </>
            )}
          </p>
        </div>
        <StatusChip status={request.status} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`driver-${request.id}`}>{t("Driver name ")}<span className="text-destructive">*</span></Label>
          <Input id={`driver-${request.id}`} value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder={t("Full name")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`phone-${request.id}`}>{t("Driver phone")}</Label>
          <Input id={`phone-${request.id}`} value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder={t("98xxxxxxxx")} inputMode="tel" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`vehicle-${request.id}`}>{t("Vehicle number ")}<span className="text-destructive">*</span></Label>
          <Input id={`vehicle-${request.id}`} value={vehicleNumber} onChange={(e) => setVehicleNumber(e.target.value)} placeholder={t("MH12 AB 1234")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`from-${request.id}`}>{t("From location")}</Label>
          <Input id={`from-${request.id}`} value={fromLocation} onChange={(e) => setFromLocation(e.target.value)} placeholder={t("Godown / plant name")} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`eta-${request.id}`}>{t("ETA note")}</Label>
          <Input id={`eta-${request.id}`} value={etaNote} onChange={(e) => setEtaNote(e.target.value)} placeholder={t("e.g. reaching site by 4 PM today")} />
        </div>
        <PhotoPicker label={t("Vehicle photos")} required urls={vehiclePhotos} onChange={setVehiclePhotos} hint={t("At least one photo of the loaded vehicle")} />
        <PhotoPicker label={t("Material photos")} required urls={materialPhotos} onChange={setMaterialPhotos} hint={t("At least one photo of the material")} />
        <PhotoPicker label={t("Invoice photos")} urls={invoicePhotos} onChange={setInvoicePhotos} />
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <div className="space-y-1.5">
            <Label htmlFor={`invno-${request.id}`}>{t("Invoice number")}</Label>
            <Input id={`invno-${request.id}`} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder={t("e.g. INV-2024-118")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`invamt-${request.id}`}>{t("Invoice amount (INR)")}</Label>
            <Input id={`invamt-${request.id}`} type="number" min="0" value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} placeholder="0" />
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor={`notes-${request.id}`}>{t("Notes")}</Label>
          <Textarea id={`notes-${request.id}`} value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder={t("Anything about this trip")} />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button
        onClick={submit}
        disabled={busy || vehiclePhotos.length === 0 || materialPhotos.length === 0}
        className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground"
      >
        <Truck className="h-4 w-4" />
        {busy ? t("Starting journey...") : t("Mark dispatched - journey started")}
      </Button>
    </div>
  );
}

/** Full-screen Vendor Partner App. */
export function VendorConsole({ vendor, onSignOut }: { vendor: VendorInfo; onSignOut: () => void }) {
  const [requests, setRequests] = useState<VRequest[] | null>(null);
  const [notifications, setNotifications] = useState<VNotification[]>([]);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const t = useT();

  const loadRequests = useCallback(async () => {
    try {
      const d = await vapi<{ requests: VRequest[] }>("/api/vendor-portal/requests");
      setRequests(d.requests);
    } catch {
      toast.error(t("Could not load your delivery requests"));
    }
  }, [t]);

  const loadNotifications = useCallback(async () => {
    try {
      const d = await vapi<{ notifications: VNotification[] }>("/api/vendor-portal/notifications");
      setNotifications(d.notifications);
    } catch {
      /* silent - bell is non-critical */
    }
  }, []);

  useEffect(() => {
    loadRequests();
    loadNotifications();
    const timer = setInterval(loadNotifications, 20000);
    return () => clearInterval(timer);
  }, [loadRequests, loadNotifications]);

  const unread = notifications.filter((n) => !n.readAt).length;

  async function accept(request: VRequest) {
    setAcceptingId(request.id);
    try {
      await vapi(`/api/vendor-portal/requests/${request.id}/accept`, { method: "POST" });
      toast.success(`${t("Accepted")}: ${request.materialName} ${t("for")} ${request.project.name}`);
      await loadRequests();
    } catch (e) {
      toast.error(e instanceof VendorApiError ? e.message : t("Could not accept the request"));
    } finally {
      setAcceptingId(null);
    }
  }

  async function signOut() {
    try {
      await vapi("/api/vendor-portal/logout", { method: "POST" });
    } catch {
      /* clearing locally regardless */
    }
    try {
      window.localStorage.removeItem(VENDOR_TOKEN_KEY);
    } catch {
      /* ignore */
    }
    onSignOut();
  }

  const newRequests = (requests ?? []).filter((r) => r.status === "SENT_TO_VENDOR");
  const accepted = (requests ?? []).filter((r) => r.status === "ACCEPTED_BY_VENDOR");
  const transit = (requests ?? []).filter((r) => r.status === "IN_TRANSIT");
  const history = (requests ?? []).filter((r) => r.status === "RECEIVED_AT_SITE" || r.status === "CLOSED");
  const [tab, setTab] = useState<"requests" | "dispatch" | "history">("requests");

  return (
    <div className="min-h-[100dvh] bg-background">
      <PortalManifest portal="vendor" />
      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-card border-b border-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{vendor.name}</p>
              <p className="text-[11px] text-muted-foreground">{t("Vendor Partner App")}</p>
            </div>
            <Badge variant="outline" className="hidden sm:inline-flex whitespace-nowrap">{vendor.category}</Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Popover open={bellOpen} onOpenChange={setBellOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted text-foreground"
                >
                  <Bell className="h-4.5 w-4.5" />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
                      {unread}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-0">
                <div className="flex items-center justify-between px-3 py-2 border-b border-border">
                  <p className="text-xs font-semibold text-foreground">{t("Notifications")}</p>
                  {unread > 0 && (
                    <button
                      type="button"
                      className="text-[11px] text-primary hover:underline"
                      onClick={async () => {
                        try {
                          await vapi("/api/vendor-portal/notifications/read", { method: "POST" });
                          loadNotifications();
                        } catch {
                          toast.error(t("Could not mark as read"));
                        }
                      }}
                    >
                      {t("Mark all read")}
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {notifications.length === 0 && (
                    <p className="px-3 py-6 text-xs text-muted-foreground text-center">{t("No notifications yet.")}</p>
                  )}
                  {notifications.map((n) => (
                    <div key={n.id} className={`px-3 py-2.5 border-b border-border/60 last:border-0 ${n.readAt ? "" : "bg-muted/50"}`}>
                      <p className="text-xs font-medium text-foreground">{n.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-muted-foreground/70 mt-1">{fmtWhen(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            <ThemeToggle className="shrink-0" />
            <LanguageSwitcher className="shrink-0" />
            <Button variant="outline" size="sm" onClick={signOut}>
              <LogOut className="h-3.5 w-3.5" /> {t("Sign out")}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-28 space-y-8">
        {tab === "requests" && (<>
        {/* a) New delivery requests */}
        <section aria-label="New delivery requests">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Inbox className="h-4 w-4" /> {t("New delivery requests")} ({newRequests.length})
          </h2>
          {!requests ? (
            <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
          ) : newRequests.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground text-center">
              {t("No new requests right now. Office approvals appear here instantly.")}
            </p>
          ) : (
            <div className="space-y-3">
              {newRequests.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                        <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" /> {r.project.name}</span>
                        {r.project.siteAddress && (
                          <>
                            <span>&bull;</span>
                            <span className="truncate">{r.project.siteAddress}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <UrgencyBadge urgency={r.urgency} />
                  </div>
                  <p className="text-xs text-muted-foreground flex flex-wrap gap-x-2">
                    {r.neededBy && (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" /> {t("Needed by")} {new Date(r.neededBy).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                      </span>
                    )}
                    <span>{t("Asked by")} {r.requestedBy.name}</span>
                    <span>&bull;</span>
                    <span>{fmtWhen(r.createdAt)}</span>
                  </p>
                  {r.remark && <p className="text-xs text-foreground/70">{t("Remark")}: {r.remark}</p>}
                  <Button
                    onClick={() => accept(r)}
                    disabled={acceptingId === r.id}
                    className="w-full sm:w-auto bg-emerald-700 hover:bg-emerald-800 text-white"
                  >
                    <Check className="h-4 w-4" /> {acceptingId === r.id ? t("Accepting...") : t("Accept request")}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
        </>) }

        {tab === "dispatch" && (<>
        {/* b) Start vehicle journey */}
        <section aria-label="Start vehicle journey">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <Truck className="h-4 w-4" /> {t("Start vehicle journey")} ({accepted.length})
          </h2>
          {requests && accepted.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground text-center">
              {t("Accepted requests appear here - fill driver, vehicle and photos, then start the journey.")}
            </p>
          ) : (
            <div className="space-y-4">
              {accepted.map((r) => (
                <DispatchCard key={r.id} request={r} onDone={loadRequests} />
              ))}
            </div>
          )}
        </section>

        {/* c) On the way */}
        <section aria-label="On the way">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <PackageCheck className="h-4 w-4" /> {t("On the way")} ({transit.length})
          </h2>
          {requests && transit.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground text-center">
              {t("Nothing in transit. Vehicles you dispatch show their live status here.")}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {transit.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                    </p>
                    <StatusChip status={r.status} />
                  </div>
                  <p className="text-xs text-muted-foreground">{r.project.name}</p>
                  {r.dispatch && (
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p>{t("Driver")} {r.dispatch.driverName}{r.dispatch.driverPhone ? ` - ${r.dispatch.driverPhone}` : ""}</p>
                      <p className="tabular-nums">{t("Vehicle")} {r.dispatch.vehicleNumber}{r.dispatch.etaNote ? ` - ${t("ETA")} ${r.dispatch.etaNote}` : ""}</p>
                      <p className="flex items-center gap-1 text-violet-700 dark:text-violet-300">
                        <Truck className="h-3 w-3" /> {t("Waiting for site confirmation")}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
        </>) }

        {tab === "history" && (<>
        {/* d) Delivery history */}
        <section aria-label="Delivery history">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" /> {t("Delivery history")} ({history.length})
          </h2>
          {requests && history.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground text-center">
              {t("Completed deliveries show here with the site receipt.")}
            </p>
          ) : (
            <div className="space-y-3">
              {history.map((r) => (
                <div key={r.id} className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                      </p>
                      <p className="text-xs text-muted-foreground">{r.project.name}</p>
                    </div>
                    <StatusChip status={r.status} />
                  </div>
                  {r.receipt ? (
                    <div className="text-xs text-muted-foreground space-y-1">
                      <p className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        {t("Received by")} {r.receivedByName ?? t("site team")} - {r.receipt.receivedQty ?? r.qty} {r.unit}
                        {!r.receipt.qtyOk && <span className="text-destructive"> {t("(shortage reported)")}</span>}
                      </p>
                      <p>{parsePhotos(r.receipt.unloadPhotos).length} {t("unloading photo(s)")} - {fmtWhen(r.receipt.receivedAt)}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t("Awaiting site confirmation.")}</p>
                  )}
                  {r.status === "CLOSED" && (
                    <p className="inline-flex items-center gap-1 rounded-full bg-emerald-800 text-emerald-50 px-2 py-0.5 text-[11px] font-medium w-fit">
                      <FileText className="h-3 w-3" /> {t("Posted to accounts")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
        </>) }
      </main>

      <BottomTabBar
        tabs={[
          { key: "requests", label: "Requests", icon: Inbox, badge: newRequests.length },
          { key: "dispatch", label: "Dispatch", icon: Truck, badge: accepted.length + transit.length },
          { key: "history", label: "History", icon: ClipboardCheck },
        ]}
        active={tab}
        onChange={setTab}
      />
    </div>
  );
}
