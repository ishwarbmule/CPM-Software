"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate, fmtDateTime, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { ReceiveMaterialDialog } from "@/components/app/material/receive-dialog";
import {
  BadgeCheck,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleDot,
  FileText,
  Package,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type PhotoUrls = string[];

type DispatchRow = {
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

type ReceiptRow = {
  receivedQty: number | null;
  qtyOk: boolean;
  shortageNote: string | null;
  unloadPhotos: string;
  notes: string | null;
  receivedAt: string;
};

type MaterialRequestRow = {
  id: string;
  projectId: string;
  vendorId?: string | null;
  materialName: string;
  qty: number;
  unit: string;
  urgency: string; // NORMAL | URGENT | CRITICAL
  status: string; // PENDING | APPROVED | SENT_TO_VENDOR | ACCEPTED_BY_VENDOR | IN_TRANSIT | RECEIVED_AT_SITE | CLOSED | REJECTED
  createdAt: string;
  neededBy: string | null;
  remark: string | null;
  requestedBy?: { name: string; role: string };
  vendor?: { id: string; name: string; category: string; phone: string } | null;
  dispatch?: DispatchRow | null;
  receipt?: ReceiptRow | null;
  receivedByName?: string | null;
};

type MaterialResponse = { requests: MaterialRequestRow[] };
type VendorOption = { id: string; name: string; category: string };
type MaterialMasterOption = { id: string; name: string; category: string; primaryUom: string; secondaryUom: string | null; weightPerUnit: number | null; weightUnit: string | null };
type MaterialSourceOption = { id: string; projectId: string | null; materialName: string; vendorId: string | null; vendorName: string };

const URGENCIES: Array<[string, string]> = [
  ["NORMAL", "Normal"],
  ["URGENT", "Urgent"],
  ["CRITICAL", "Critical - work is stopping"],
];

const NO_VENDOR = "__none__";

/** Delivery-pipeline status colors (palette accents are status-only). */
function MaterialStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    SENT_TO_VENDOR: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
    ACCEPTED_BY_VENDOR: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30",
    IN_TRANSIT: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/30",
    RECEIVED_AT_SITE: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
    CLOSED: "bg-emerald-800 text-emerald-50 border border-emerald-800",
  };
  const cls = map[status];
  if (!cls) return <StatusBadge status={status} />;
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${cls}`}>{statusLabel(status)}</span>;
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    PENDING: "PENDING",
    APPROVED: "APPROVED",
    REJECTED: "REJECTED",
    SENT_TO_VENDOR: "SENT TO VENDOR",
    ACCEPTED_BY_VENDOR: "VENDOR ACCEPTED",
    IN_TRANSIT: "IN TRANSIT",
    RECEIVED_AT_SITE: "RECEIVED AT SITE",
    CLOSED: "CLOSED",
  };
  return labels[status] ?? status;
}

const PIPELINE_STEPS = [
  "Created",
  "Approved",
  "Sent to vendor",
  "Accepted",
  "Vehicle in transit",
  "Received at site",
  "Closed & posted",
];

/** Index of the last completed step for a status (-1 = only row exists). */
function pipelineIndex(status: string): number {
  const map: Record<string, number> = {
    PENDING: 0,
    APPROVED: 1,
    SENT_TO_VENDOR: 2,
    ACCEPTED_BY_VENDOR: 3,
    IN_TRANSIT: 4,
    RECEIVED_AT_SITE: 5,
    CLOSED: 6,
  };
  return map[status] ?? 0;
}

function PipelineStepper({ status }: { status: string }) {
  const t = useT();
  if (status === "REJECTED") {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
        <CircleDot className="h-3.5 w-3.5" /> {t("Rejected in approval - no delivery will happen.")}
      </p>
    );
  }
  const done = pipelineIndex(status);
  return (
    <ol className="flex flex-wrap items-center gap-y-2">
      {PIPELINE_STEPS.map((label, i) => {
        const isDone = i <= done;
        const isCurrent = i === Math.min(done + 1, PIPELINE_STEPS.length - 1) && done < PIPELINE_STEPS.length - 1;
        return (
          <li key={label} className="flex items-center">
            <span
              className={`flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-medium ${
                isDone
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : isCurrent
                    ? "bg-primary/10 text-foreground ring-1 ring-primary/40"
                    : "text-muted-foreground/70"
              }`}
            >
              {isDone ? (
                <Check className="h-3 w-3" />
              ) : isCurrent ? (
                <CircleDot className="h-3 w-3 animate-pulse" />
              ) : (
                <Circle className="h-3 w-3" />
              )}
              {label ? (
                <>{t(label)}</>
              ) : (
                <>{label}</>
              )}
            </span>
            {i < PIPELINE_STEPS.length - 1 && (
              <span className={`mx-1 h-px w-3 ${isDone ? "bg-emerald-400" : "bg-border"}`} aria-hidden />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function parsePhotos(raw: string | null | undefined): PhotoUrls {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as PhotoUrls) : [];
  } catch {
    return [];
  }
}

function PhotoGrid({ urls, label }: { urls: PhotoUrls; label: string }) {
  if (urls.length === 0) return null;
  return (
    <div>
      <p className="text-[11px] font-medium text-muted-foreground mb-1.5">{label}</p>
      <div className="flex flex-wrap gap-2">
        {urls.map((url) => (
          <img key={url} src={url} alt={label} className="h-20 w-20 rounded-md object-cover border border-border" />
        ))}
      </div>
    </div>
  );
}

/** SECTION: Material Requests - quantity-only requests with the vendor delivery pipeline. */
export function MaterialRequestsSection({ session, projectId, isMirror }: SectionProps) {
  const t = useT();
  const role = session.user?.role ?? "";
  const canEnter = role === "CEO" || role === "MANAGER";
  const blind = ["SITE_ENGINEER", "SUPERVISOR", "MACHINE_OPERATOR"].includes(role);
  const canClose = role === "CEO" || role === "FINANCE";
  const canReceive = role === "SITE_ENGINEER" || role === "SUPERVISOR";

  const [data, setData] = useState<MaterialResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [materialOptions, setMaterialOptions] = useState<MaterialMasterOption[]>([]);
  const [sources, setSources] = useState<MaterialSourceOption[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [receiveFor, setReceiveFor] = useState<MaterialRequestRow | null>(null);

  // New request form
  const [materialName, setMaterialName] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [urgency, setUrgency] = useState("NORMAL");
  const [neededBy, setNeededBy] = useState("");
  const [remark, setRemark] = useState("");
  const [vendorId, setVendorId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<MaterialResponse>(`/api/requests/material?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load material requests"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  // Vendor picker + masters (CEO/MANAGER only): /api/vendors is restricted to admin-side roles.
  useEffect(() => {
    if (!canEnter) return;
    api<{ vendors: VendorOption[] }>("/api/vendors")
      .then((d) => setVendors(d.vendors))
      .catch(() => setVendors([]));
    api<{ materials: MaterialMasterOption[] }>("/api/masters/materials")
      .then((d) => setMaterialOptions(d.materials))
      .catch(() => setMaterialOptions([]));
    api<{ sources: MaterialSourceOption[] }>("/api/material-sources")
      .then((d) => setSources(d.sources))
      .catch(() => setSources([]));
  }, [canEnter]);

  // Library match: auto-fill the unit + weight hint when the typed material exists in the master library.
  const matchedMaterial = useMemo(() => {
    const q = materialName.trim().toLowerCase();
    if (!q) return null;
    return materialOptions.find((m) => m.name.toLowerCase() === q) ?? null;
  }, [materialName, materialOptions]);

  useEffect(() => {
    if (matchedMaterial?.primaryUom) setUnit(matchedMaterial.primaryUom);
  }, [matchedMaterial]);

  // Sourcing rule match: project rules win over firm-wide rules.
  const suggestedSource = useMemo(() => {
    const q = materialName.trim().toLowerCase();
    if (!q) return null;
    const hits = sources.filter((s) => s.materialName.toLowerCase() === q);
    return hits.find((s) => s.projectId === projectId) ?? hits.find((s) => s.projectId === null) ?? null;
  }, [materialName, sources, projectId]);

  async function submitRequest() {
    setBusy(true);
    try {
      await api("/api/requests/material", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          materialName: materialName.trim(),
          qty: Number(qty),
          unit: unit.trim() || "Nos",
          urgency,
          ...(neededBy ? { neededBy: new Date(`${neededBy}T18:00:00`).toISOString() } : {}),
          ...(remark.trim() ? { remark: remark.trim() } : {}),
          ...(vendorId ? { vendorId } : {}),
        }),
      });
      toast.success(
        vendorId ? t("Request submitted - it goes to the vendor's app on approval") : t("Request submitted for approval")
      );
      setMaterialName("");
      setQty("");
      setUnit("");
      setUrgency("NORMAL");
      setNeededBy("");
      setRemark("");
      setVendorId(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not submit the request"));
    } finally {
      setBusy(false);
    }
  }

  async function closeRequest(id: string) {
    setBusy(true);
    try {
      await api<{ ok: boolean; grnNumber: string; postedToLedger: boolean }>(`/api/requests/material/${id}/close`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      toast.success(t("Posted to Financial & Accounting"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not close the delivery"));
    } finally {
      setBusy(false);
    }
  }

  const requestValid =
    materialName.trim().length >= 2 && Number(qty) > 0 && unit.trim().length >= 1;

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <>
      <Workbench
      formTitle={isMirror ? t("Read-only mirrored project") : t("New material request")}
      historyTitle={t("Request history")}
      historyCount={data.requests.length}
      form={
        isMirror ? (
          <div className="rounded-lg border border-border bg-muted/40 px-4 py-6 text-center">
            <p className="text-sm font-medium">{t("Mirrored from the GST firm")}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("This is a view-only copy - details, tasks and materials sync automatically from the original project. Raise requests from the GST firm.")}
            </p>
          </div>
        ) : canEnter ? (
          <div className="space-y-4">
            <Field
              label={t("Material")}
              hint={
                matchedMaterial?.weightPerUnit != null
                  ? t("{w} {u} per {unit} - as per the material library")
                      .replace("{w}", String(matchedMaterial.weightPerUnit))
                      .replace("{u}", matchedMaterial.weightUnit ?? "kg")
                      .replace("{unit}", matchedMaterial.primaryUom)
                  : t("Pick from the library or type any custom material.")
              }
            >
              <Input
                value={materialName}
                onChange={(e) => setMaterialName(e.target.value)}
                placeholder={t("e.g. Cement OPC 53")}
                list="decpm-request-materials"
                autoComplete="off"
              />
              <datalist id="decpm-request-materials">
                {materialOptions.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.category} · {m.primaryUom}
                  </option>
                ))}
              </datalist>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Quantity")}>
                <Input
                  type="number"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  placeholder="0"
                  min="0"
                />
              </Field>
              <Field label={t("Unit")}>
                <Input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={t("e.g. Bags, Nos, Cum")}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Urgency")}>
                <Select value={urgency} onValueChange={setUrgency}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {URGENCIES.map(([k, label]) => (
                      <SelectItem key={k} value={k}>
                        {t(label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Needed by (optional)")}>
                <Input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
              </Field>
            </div>
            <Field label={t("Assign vendor (optional)")}>
              <Select
                value={vendorId ?? NO_VENDOR}
                onValueChange={(v) => setVendorId(v === NO_VENDOR ? null : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("No vendor assigned")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_VENDOR}>{t("No vendor (internal purchase)")}</SelectItem>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name} &middot; {v.category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {suggestedSource && !vendorId && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2">
                  <p className="text-[11px] text-sky-700 dark:text-sky-300">
                    <span className="font-semibold">{t("Sourcing rule:")}</span>{" "}
                    {t("{material} is picked from {vendor}")
                      .replace("{material}", suggestedSource.materialName)
                      .replace("{vendor}", suggestedSource.vendorName)}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0"
                    onClick={() => {
                      const match = vendors.find((v) => v.id === suggestedSource.vendorId);
                      if (match) setVendorId(match.id);
                    }}
                    disabled={!suggestedSource.vendorId || !vendors.some((v) => v.id === suggestedSource.vendorId)}
                  >
                    {t("Use this vendor")}
                  </Button>
                </div>
              )}
            </Field>
            <Field label={t("Remark (optional)")}>
              <Textarea
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder={t("For which activity, e.g. slab casting of Tower A")}
                rows={2}
              />
            </Field>
            <p className="text-[11px] text-muted-foreground">
              {t("Requests carry quantity only - no rates. It goes for approval right after submit.")}
              {vendorId
                ? " " + t("With a vendor selected, approval sends the request straight to the vendor's app with a notification.")
                : ""}
            </p>
            <Button onClick={submitRequest} disabled={busy || !requestValid} className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground">
              {busy ? t("Submitting...") : t("Submit request")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Read-only view: material requests are raised by the CEO, Manager or site engineers.")}
          </p>
        )
      }
      history={
        data.requests.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No material requests yet for this project.")}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {data.requests.map((r) => {
                const open = expandedId === r.id;
                const photos = (raw: string) => parsePhotos(raw);
                return (
                  <li key={r.id} className="hover:bg-muted/50">
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : r.id)}
                      className="w-full px-4 py-3 flex items-start justify-between gap-3 text-left"
                      aria-expanded={open}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground">
                          {r.materialName} &mdash; <span className="tabular-nums">{r.qty} {r.unit}</span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                          {r.requestedBy?.name && (
                            <>
                              <span>{t("By")} {r.requestedBy.name}</span>
                              <span className="text-border">&bull;</span>
                            </>
                          )}
                          {r.vendor?.name && (
                            <>
                              <span className="inline-flex items-center gap-1">
                                <Truck className="h-3 w-3" /> {r.vendor.name}
                              </span>
                              <span className="text-border">&bull;</span>
                            </>
                          )}
                          <span>{fmtDateTime(r.createdAt)}</span>
                          {r.neededBy && (
                            <>
                              <span className="text-border">&bull;</span>
                              <span>{t("Needed by {x}").replace("{x}", fmtDate(r.neededBy))}</span>
                            </>
                          )}
                        </p>
                        {r.remark && <p className="text-xs text-foreground/70 mt-0.5">{t("Remark:")} {r.remark}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <StatusBadge status={r.urgency} />
                        <MaterialStatusBadge status={r.status} />
                        {open ? (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>

                    {open && (
                      <div className="px-4 pb-4 space-y-4 border-t border-border/60 pt-3">
                        <PipelineStepper status={r.status} />

                        {/* Vendor dispatch journey - invoice block hidden for pricing-blind roles */}
                        {r.dispatch && (
                          <div className="rounded-lg border border-border bg-card p-3 space-y-3">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                              <Truck className="h-3.5 w-3.5 text-primary" /> {t("Vehicle journey")}
                            </p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                              <p className="text-muted-foreground">{t("Driver:")} <span className="text-foreground">{r.dispatch.driverName}</span></p>
                              <p className="text-muted-foreground">{t("Phone:")} <span className="text-foreground">{r.dispatch.driverPhone ?? "-"}</span></p>
                              <p className="text-muted-foreground">{t("Vehicle:")} <span className="text-foreground tabular-nums">{r.dispatch.vehicleNumber}</span></p>
                              <p className="text-muted-foreground">{t("From:")} <span className="text-foreground">{r.dispatch.fromLocation ?? "-"}</span></p>
                              <p className="text-muted-foreground col-span-2">ETA: <span className="text-foreground">{r.dispatch.etaNote ?? "-"}</span></p>
                            </div>
                            <PhotoGrid label={t("Vehicle photos")} urls={photos(r.dispatch.vehiclePhotos)} />
                            <PhotoGrid label={t("Material photos")} urls={photos(r.dispatch.materialPhotos)} />
                            {!blind && (
                              <div className="rounded-md bg-muted/60 border border-border p-2.5 space-y-2">
                                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                                  <FileText className="h-3.5 w-3.5" /> {t("Invoice")}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {t("Number:")} <span className="text-foreground">{r.dispatch.invoiceNumber ?? "-"}</span>
                                  &nbsp;&middot;&nbsp; {t("Amount:")} <span className="text-foreground">{money(r.dispatch.invoiceAmount)}</span>
                                </p>
                                <PhotoGrid label={t("Invoice photos")} urls={photos(r.dispatch.invoicePhotos)} />
                              </div>
                            )}
                            {r.dispatch.notes && (
                              <p className="text-xs text-muted-foreground">{t("Notes:")} {r.dispatch.notes}</p>
                            )}
                            <p className="text-[11px] text-muted-foreground/70">{t("Dispatched")} {fmtDateTime(r.dispatch.dispatchedAt)}</p>
                          </div>
                        )}

                        {/* Site receipt confirmation */}
                        {r.receipt && (
                          <div className="rounded-lg border border-border bg-card p-3 space-y-3">
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                              <BadgeCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> {t("Received at site")}
                            </p>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                              <p className="text-muted-foreground">
                                {t("Received by:")} <span className="text-foreground">{r.receivedByName ?? t("Site team")}</span>
                              </p>
                              <p className="text-muted-foreground">
                                {t("Qty received:")} <span className="text-foreground tabular-nums">{r.receipt.receivedQty ?? r.qty} {r.unit}</span>
                              </p>
                              <p className={`col-span-2 ${r.receipt.qtyOk ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`}>
                                {r.receipt.qtyOk ? t("Quantity correct") : t("Shortage: {x}").replace("{x}", r.receipt.shortageNote ?? "-")}
                              </p>
                            </div>
                            <PhotoGrid label={t("Unloading photos")} urls={photos(r.receipt.unloadPhotos)} />
                            {r.receipt.notes && <p className="text-xs text-muted-foreground">{t("Notes:")} {r.receipt.notes}</p>}
                            <p className="text-[11px] text-muted-foreground/70">{t("Received")} {fmtDateTime(r.receipt.receivedAt)}</p>
                          </div>
                        )}

                        {/* Role actions */}
                        <div className="flex flex-wrap items-center gap-2">
                          {canClose && r.status === "RECEIVED_AT_SITE" && (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => closeRequest(r.id)}
                              className="bg-emerald-700 hover:bg-emerald-800 text-white"
                            >
                              {t("Final approve & post to accounts")}
                            </Button>
                          )}
                          {canReceive && r.status === "IN_TRANSIT" && (
                            <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground" onClick={() => setReceiveFor(r)}>
                              {t("Receive material")}
                            </Button>
                          )}
                          {canEnter && r.status === "APPROVED" && !r.vendorId && (
                            <p className="text-[11px] text-muted-foreground">
                              {t("No vendor assigned - vendor gets it on approval only if a vendor was selected.")}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="px-4 py-2.5 border-t border-border text-xs text-muted-foreground">
              {t("Click a row for the delivery pipeline, vehicle journey and site receipt. CLOSED means posted to accounts.")}
            </p>
          </>
        )
      }
    />

      {/* Shared receive dialog (site confirmation with unloading photos) */}
      <ReceiveMaterialDialog
        open={!!receiveFor}
        onOpenChange={(v) => (v ? null : setReceiveFor(null))}
        request={receiveFor}
        onDone={load}
      />
    </>
  );
}
