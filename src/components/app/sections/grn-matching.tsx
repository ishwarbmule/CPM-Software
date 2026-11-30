"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate, money } from "@/lib/client";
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
import { Boxes, PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, isAuditorOf, type SectionProps } from "./workbench";

type PORow = { id: string; poNumber: string; vendorName: string; materialName: string; unit: string; status: string };
type GatePassRow = { id: string; passNumber: string; vehicleNumber: string; material: string };
type GRNRow = {
  id: string;
  grnNumber: string;
  projectId: string;
  poId: string | null;
  vendorName: string;
  materialName: string;
  qtyReceived: number;
  unit: string;
  invoiceNumber: string | null;
  invoiceAmount: number | null;
  gatePassId: string | null;
  note: string | null;
  createdAt: string;
};

type GRNResponse = { goodsReceipts: GRNRow[] };
type POSResponse = { purchaseOrders: PORow[] };
type PassesResponse = { gatePasses: GatePassRow[] };

const NONE = "NONE";

/** SECTION: GRN (goods receipts). Left = record inward receipt, right = GRN history only. */
export function GrnMatchingSection({ session, projectId }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);

  const [grns, setGrns] = useState<GRNRow[] | null>(null);
  const [pos, setPos] = useState<PORow[]>([]);
  const [passes, setPasses] = useState<GatePassRow[]>([]);
  const [busy, setBusy] = useState(false);

  // New GRN form
  const [poId, setPoId] = useState(NONE);
  const [vendorName, setVendorName] = useState("");
  const [materialName, setMaterialName] = useState("");
  const [qtyReceived, setQtyReceived] = useState("");
  const [unit, setUnit] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [gatePassId, setGatePassId] = useState(NONE);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const [g, p, gp] = await Promise.all([
        api<GRNResponse>(`/api/grn?projectId=${projectId}`),
        api<POSResponse>(`/api/purchase-orders?projectId=${projectId}`).catch(() => ({ purchaseOrders: [] as PORow[] })),
        api<PassesResponse>(`/api/gate-passes?projectId=${projectId}&type=INWARD`).catch(
          () => ({ gatePasses: [] as GatePassRow[] })
        ),
      ]);
      setGrns(g.goodsReceipts);
      setPos(p.purchaseOrders);
      setPasses(gp.gatePasses);
    } catch {
      toast.error(t("Could not load goods receipts"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  function pickPo(value: string) {
    setPoId(value);
    const po = pos.find((p) => p.id === value);
    if (po) {
      setVendorName(po.vendorName);
      setMaterialName(po.materialName);
      setUnit(po.unit);
    }
  }

  async function saveGRN() {
    setBusy(true);
    try {
      await api("/api/grn", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          poId: poId !== NONE ? poId : undefined,
          vendorName,
          materialName,
          qtyReceived: Number(qtyReceived),
          unit,
          invoiceNumber: invoiceNumber.trim() || undefined,
          invoiceAmount: invoiceAmount ? Number(invoiceAmount) : undefined,
          gatePassId: gatePassId !== NONE ? gatePassId : undefined,
          note: note.trim() || undefined,
        }),
      });
      toast.success(t("GRN recorded"));
      setPoId(NONE);
      setVendorName("");
      setMaterialName("");
      setQtyReceived("");
      setUnit("");
      setInvoiceNumber("");
      setInvoiceAmount("");
      setGatePassId(NONE);
      setNote("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not record the GRN"));
    } finally {
      setBusy(false);
    }
  }

  if (!grns) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const linkablePOs = pos.filter((p) => p.status === "APPROVED" || p.status === "DELIVERED");
  const poNumberById = new Map(pos.map((p) => [p.id, p.poNumber]));
  const passNumberById = new Map(passes.map((p) => [p.id, p.passNumber]));
  const totalQty = grns.reduce((a, g) => a + g.qtyReceived, 0);
  const formValid =
    vendorName.trim().length >= 2 && materialName.trim().length >= 2 && Number(qtyReceived) > 0 && unit.trim().length >= 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="bg-card rounded-xl border border-border px-4 py-3 flex items-center gap-3 min-w-56">
          <div className="h-9 w-9 rounded-lg bg-blue-950 text-white flex items-center justify-center">
            <Boxes className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t("Receipts on record (this project)")}</p>
            <p className="text-lg font-bold tabular-nums text-foreground">{grns.length}</p>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border px-4 py-3 min-w-40">
          <p className="text-xs text-muted-foreground">{t("Total qty received")}</p>
          <p className="text-lg font-bold tabular-nums text-foreground">{totalQty}</p>
        </div>
      </div>

      <Workbench
        formTitle={t("Record goods receipt (GRN)")}
        historyTitle={t("GRN history")}
        historyCount={grns.length}
        form={
          readOnly ? (
            <p className="text-sm text-muted-foreground py-6 text-center">
              {t("Auditor view: GRNs are recorded by the site team, CEO or Manager when material reaches the gate.")}
            </p>
          ) : (
            <div className="space-y-4">
              <Field label={t("Against PO (optional)")} hint={t("Approved/delivered POs only; picking one fills vendor, material and unit.")}>
                <Select value={poId} onValueChange={pickPo}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("No PO (direct receipt)")}</SelectItem>
                    {linkablePOs.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.poNumber} &middot; {p.materialName} ({p.vendorName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Vendor name")}>
                  <Input value={vendorName} onChange={(e) => setVendorName(e.target.value)} />
                </Field>
                <Field label={t("Material")}>
                  <Input value={materialName} onChange={(e) => setMaterialName(e.target.value)} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Qty received")}>
                  <Input
                    type="number"
                    value={qtyReceived}
                    onChange={(e) => setQtyReceived(e.target.value)}
                    min="0"
                    placeholder="0"
                  />
                </Field>
                <Field label={t("Unit")}>
                  <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder={t("bags / MT / trip")} />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("Invoice number")}>
                  <Input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder={t("Optional")}
                  />
                </Field>
                <Field label={t("Invoice amount (Rs)")}>
                  <Input
                    type="number"
                    value={invoiceAmount}
                    onChange={(e) => setInvoiceAmount(e.target.value)}
                    min="0"
                    placeholder={t("Optional")}
                  />
                </Field>
              </div>
              <Field label={t("Inward gate pass (optional)")}>
                <Select value={gatePassId} onValueChange={setGatePassId}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t("No gate pass")}</SelectItem>
                    {passes.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.passNumber} &middot; {p.vehicleNumber} &middot; {p.material}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Note")} hint={t("Vehicle number, weighbridge reading, damage remarks...")}>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Optional")} rows={2} />
              </Field>
              <Button
                onClick={saveGRN}
                disabled={busy || !formValid}
                className="w-full h-11 bg-blue-800 hover:bg-blue-900"
              >
                {busy ? t("Saving...") : t("Record GRN")}
              </Button>
            </div>
          )
        }
        history={
          grns.length === 0 ? (
            <div className="p-10 text-center">
              <Boxes className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No goods receipts yet. Record a GRN when material reaches the site gate; vendor bills are then matched against PO + GRN automatically.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {grns.map((g) => (
                <li key={g.id} className="px-4 py-3 flex items-start gap-3 hover:bg-muted">
                  <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 bg-muted text-muted-foreground">
                    <PackageCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">
                        {g.grnNumber} &middot; {g.materialName}
                      </p>
                      <p className="text-sm font-semibold tabular-nums shrink-0 text-foreground">
                        {g.qtyReceived} {g.unit}
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                      <span>{g.vendorName}</span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      <span>{fmtDate(g.createdAt)}</span>
                      {g.gatePassId && (
                        <>
                          <span className="text-muted-foreground/50">&bull;</span>
                          <span>{t("Pass {x}").replace("{x}", passNumberById.get(g.gatePassId) ?? "-")}</span>
                        </>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                      <span>{t("Against PO:")} {g.poId ? poNumberById.get(g.poId) ?? "-" : t("direct receipt")}</span>
                      <span className="text-muted-foreground/50">&bull;</span>
                      <span>
                        {t("Invoice:")} {g.invoiceNumber || "-"}
                        {g.invoiceAmount != null ? ` (${money(g.invoiceAmount)})` : ""}
                      </span>
                    </p>
                    {g.note && (
                      <p className="text-[11px] text-muted-foreground/70 mt-0.5 truncate" title={g.note}>
                        {g.note}
                      </p>
                    )}
                    <div className="mt-1.5">
                      <StatusBadge status="RECORDED" />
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
