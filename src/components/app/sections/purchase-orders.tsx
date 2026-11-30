"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, compactMoney, fmtDate, money } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { PackageCheck, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, isAuditorOf, type SectionProps } from "./workbench";

type VendorRow = { id: string; name: string };

type PORow = {
  id: string;
  poNumber: string;
  projectId: string;
  vendorId: string | null;
  vendorName: string;
  materialName: string;
  qty: number;
  unit: string;
  rate: number;
  totalAmount: number;
  gstAmount: number;
  status: string; // PENDING | SENT | APPROVED | REJECTED | DELIVERED | CLOSED
  expectedDate: string | null;
  notes: string | null;
  createdAt: string;
};

type POSResponse = { purchaseOrders: PORow[] };
type VendorsResponse = { vendors: VendorRow[] };

const OTHER = "OTHER";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** SECTION: Purchase Orders. Left = raise a PO, right = PO history with lifecycle actions. */
export function PurchaseOrdersSection({ session, projectId, taxType }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canAdvance = canDecide(session); // status lifecycle buttons: CEO & FINANCE
  const isGst = taxType === "GST";

  const [pos, setPos] = useState<PORow[] | null>(null);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New PO form
  const [vendorId, setVendorId] = useState(OTHER);
  const [manualVendor, setManualVendor] = useState("");
  const [materialName, setMaterialName] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [rate, setRate] = useState("");
  const [gstPercent, setGstPercent] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    try {
      const [d, v] = await Promise.all([
        api<POSResponse>(`/api/purchase-orders?projectId=${projectId}`),
        api<VendorsResponse>("/api/vendors").catch(() => ({ vendors: [] as VendorRow[] })),
      ]);
      setPos(d.purchaseOrders);
      setVendors(v.vendors);
    } catch {
      toast.error(t("Could not load purchase orders"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  async function createPO() {
    setBusy(true);
    try {
      const picked = vendors.find((v) => v.id === vendorId);
      const vendorName = picked ? picked.name : manualVendor.trim();
      await api("/api/purchase-orders", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          vendorId: picked ? picked.id : undefined,
          vendorName,
          materialName,
          qty: Number(qty),
          unit,
          rate: Number(rate),
          gstPercent: isGst && gstPercent ? Number(gstPercent) : undefined,
          expectedDate: expectedDate ? new Date(`${expectedDate}T12:00:00`).toISOString() : undefined,
          notes: notes.trim() || undefined,
        }),
      });
      toast.success(t("PO created and sent for approval"));
      setVendorId(OTHER);
      setManualVendor("");
      setMaterialName("");
      setQty("");
      setUnit("");
      setRate("");
      setGstPercent("");
      setExpectedDate("");
      setNotes("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the purchase order"));
    } finally {
      setBusy(false);
    }
  }

  async function advance(po: PORow, action: "MARK_DELIVERED" | "MARK_CLOSED") {
    setBusyId(po.id);
    try {
      await api(`/api/purchase-orders/${po.id}`, { method: "PATCH", body: JSON.stringify({ action }) });
      toast.success(action === "MARK_DELIVERED" ? t("PO marked delivered") : t("PO closed"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the purchase order"));
    } finally {
      setBusyId(null);
    }
  }

  if (!pos) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const pickedVendor = vendors.find((v) => v.id === vendorId);
  const vendorNameResolved = pickedVendor ? pickedVendor.name : manualVendor.trim();
  const qtyNum = Number(qty) || 0;
  const rateNum = Number(rate) || 0;
  const baseTotal = round2(qtyNum * rateNum);
  const gstPct = Number(gstPercent) || 18;
  const gstAmt = isGst ? round2((baseTotal * gstPct) / 100) : 0;
  const grandTotal = round2(baseTotal + gstAmt);
  const formValid =
    vendorNameResolved.length >= 2 &&
    materialName.trim().length >= 2 &&
    qtyNum > 0 &&
    unit.trim().length >= 1 &&
    rateNum > 0;

  const totalValue = pos.reduce((a, p) => a + p.totalAmount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <ShoppingCart className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Purchase orders (this project)")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{pos.length}</p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Total order value")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{compactMoney(totalValue)}</p>
        </div>
      </div>

      <Workbench
        formTitle={t("Raise a purchase order")}
        historyTitle={t("PO history")}
        historyCount={pos.length}
        form={
          readOnly ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: purchase orders are raised by the site team, CEO or Finance.")}
            </p>
          ) : (
            <div className="space-y-4">
              <Field label={t("Vendor")} hint={t("Pick from the directory, or choose Other for a one-off vendor.")}>
                <Select value={vendorId} onValueChange={setVendorId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("Select vendor")} />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER}>{t("Other (enter name)")}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              {!pickedVendor && (
                <Field label={t("Vendor name")}>
                  <Input
                    value={manualVendor}
                    onChange={(e) => setManualVendor(e.target.value)}
                    placeholder={t("One-off vendor name")}
                  />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Material")}>
                  <Input
                    value={materialName}
                    onChange={(e) => setMaterialName(e.target.value)}
                    placeholder={t("e.g. OPC Cement 53 grade")}
                  />
                </Field>
                <Field label={t("Expected date")}>
                  <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label={t("Qty")}>
                  <Input type="number" value={qty} onChange={(e) => setQty(e.target.value)} min="0" placeholder="0" />
                </Field>
                <Field label={t("Unit")}>
                  <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t("bags / MT / trip")} />
                </Field>
                <Field label={t("Rate (Rs)")}>
                  <Input type="number" value={rate} onChange={(e) => setRate(e.target.value)} min="0" placeholder="0" />
                </Field>
              </div>
              {isGst && (
                <Field label={t("GST % (optional, default 18)")}>
                  <Input
                    type="number"
                    value={gstPercent}
                    onChange={(e) => setGstPercent(e.target.value)}
                    min="0"
                    max="100"
                    placeholder="18"
                  />
                </Field>
              )}
              {baseTotal > 0 && (
                <div className="rounded-lg bg-muted/50 border border-border px-3 py-2 text-xs space-y-1">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{t("Base total ({q} \u00D7 {r})").replace("{q}", String(qtyNum)).replace("{r}", money(rateNum))}</span>
                    <span className="tabular-nums">{money(baseTotal)}</span>
                  </div>
                  {isGst && (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>{t("GST")} ({gstPct}%)</span>
                      <span className="tabular-nums">{money(gstAmt)}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between font-semibold text-foreground border-t border-border pt-1">
                    <span>{t("PO total")}</span>
                    <span className="tabular-nums">{money(grandTotal)}</span>
                  </div>
                </div>
              )}
              <Field label={t("Notes")} hint={t("Rate contract reference, delivery instructions...")}>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("Optional")}
                  rows={2}
                />
              </Field>
              <Button
                onClick={createPO}
                disabled={busy || !formValid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Creating...") : t("Create PO (goes for approval)")}
              </Button>
            </div>
          )
        }
        history={
          pos.length === 0 ? (
            <div className="p-10 text-center">
              <ShoppingCart className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No purchase orders yet for this project. Raise a PO for rate contracts and material bookings.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {pos.map((po) => (
                <li key={po.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                  <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-muted text-muted-foreground">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">
                        {po.poNumber} &middot; {po.materialName}
                      </p>
                      <p className="text-sm font-semibold tabular-nums shrink-0 text-foreground">
                        {money(po.totalAmount)}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                      <span>{po.vendorName}</span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      <span>
                        {po.qty} {po.unit} @ {money(po.rate)}
                      </span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      <span>{t("Expected {x}").replace("{x}", po.expectedDate ? fmtDate(po.expectedDate) : "-")}</span>
                    </p>
                    {isGst && po.gstAmount > 0 && (
                      <p className="text-[11px] text-muted-foreground/70 mt-0.5">{t("Tax {x} included in approval").replace("{x}", money(po.gstAmount))}</p>
                    )}
                    {po.notes && (
                      <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate" title={po.notes}>
                        {po.notes}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                      <StatusBadge status={po.status} />
                      {canAdvance && po.status === "APPROVED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 text-xs"
                          disabled={busyId === po.id}
                          onClick={() => advance(po, "MARK_DELIVERED")}
                        >
                          <PackageCheck className="h-3 w-3" /> {t("Mark delivered")}
                        </Button>
                      )}
                      {canAdvance && po.status === "DELIVERED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          disabled={busyId === po.id}
                          onClick={() => advance(po, "MARK_CLOSED")}
                        >
                          {t("Close PO")}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      />
    </div>
  );
}
