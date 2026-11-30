"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDateTime } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/app/shell";
import { ArrowDownToLine, ArrowUpFromLine, Truck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type GatePassRow = {
  id: string;
  projectId: string;
  type: string; // INWARD | OUTWARD
  passNumber: string;
  vehicleNumber: string;
  party: string;
  material: string;
  purpose: string | null;
  grossWeight: number | null;
  tareWeight: number | null;
  netWeight: number | null;
  weighbridgePhotoUrl: string | null;
  status: string; // REGISTERED | PENDING_APPROVAL | APPROVED | REJECTED
  createdAt: string;
};

type GatePassResponse = { gatePasses: GatePassRow[] };

const round = (n: number) => Math.round(n * 100) / 100;

const TYPE_STYLES: Record<string, string> = {
  INWARD: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30",
  OUTWARD: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30",
};

/** SECTION: Gate Register - every vehicle movement in and out of site, with weighbridge weights. */
export function GateRegisterSection({ session, projectId }: SectionProps) {
  const t = useT();
  const role = session.user?.role ?? "";
  const canEnter = role === "CEO" || role === "FINANCE" || role === "MANAGER";

  const [data, setData] = useState<GatePassResponse | null>(null);
  const [busy, setBusy] = useState(false);

  // New gate pass form
  const [type, setType] = useState("INWARD");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [party, setParty] = useState("");
  const [material, setMaterial] = useState("");
  const [purpose, setPurpose] = useState("");
  const [grossWeight, setGrossWeight] = useState("");
  const [tareWeight, setTareWeight] = useState("");
  const [netWeight, setNetWeight] = useState("");

  const load = useCallback(async () => {
    try {
      const d = await api<GatePassResponse>(`/api/gate-passes?projectId=${projectId}`);
      setData(d);
    } catch {
      toast.error(t("Could not load gate passes"));
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const gross = Number(grossWeight);
  const tare = Number(tareWeight);
  const computedNet =
    Number.isFinite(gross) && Number.isFinite(tare) && gross > 0 && tare >= 0 && gross > tare
      ? round(gross - tare)
      : null;

  useEffect(() => {
    if (computedNet != null) setNetWeight(String(computedNet));
  }, [computedNet]);

  async function registerPass() {
    setBusy(true);
    try {
      const d = await api<{ gatePass: { passNumber: string } }>("/api/gate-passes", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          type,
          vehicleNumber: vehicleNumber.trim().toUpperCase(),
          party: party.trim(),
          material: material.trim(),
          ...(type === "OUTWARD" && purpose.trim() ? { purpose: purpose.trim() } : {}),
          ...(grossWeight ? { grossWeight: gross } : {}),
          ...(tareWeight ? { tareWeight: tare } : {}),
          ...(netWeight ? { netWeight: Number(netWeight) } : {}),
        }),
      });
      toast.success(
        type === "INWARD"
          ? t("Inward pass {x} registered").replace("{x}", d.gatePass.passNumber)
          : t("Outward pass {x} sent for approval").replace("{x}", d.gatePass.passNumber)
      );
      setType("INWARD");
      setVehicleNumber("");
      setParty("");
      setMaterial("");
      setPurpose("");
      setGrossWeight("");
      setTareWeight("");
      setNetWeight("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not register the gate pass"));
    } finally {
      setBusy(false);
    }
  }

  const passValid =
    vehicleNumber.trim().length >= 3 && party.trim().length >= 2 && material.trim().length >= 2;

  const netOf = (r: GatePassRow): number | null => {
    if (r.netWeight != null) return r.netWeight;
    if (r.grossWeight != null && r.tareWeight != null) return round(r.grossWeight - r.tareWeight);
    return null;
  };

  if (!data) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  return (
    <Workbench
      formTitle={t("Register gate pass")}
      historyTitle={t("Gate pass history")}
      historyCount={data.gatePasses.length}
      form={
        canEnter ? (
          <div className="space-y-4">
            <Field label={t("Type")}>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="INWARD">
                    <span className="flex items-center gap-1.5">
                      <ArrowDownToLine className="h-3.5 w-3.5" /> {t("Inward (material receiving)")}
                    </span>
                  </SelectItem>
                  <SelectItem value="OUTWARD">
                    <span className="flex items-center gap-1.5">
                      <ArrowUpFromLine className="h-3.5 w-3.5" /> {t("Outward (material dispatch)")}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {type === "OUTWARD" && (
              <p className="rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 px-3 py-2 text-xs">
                {t("Outward passes are created as PENDING APPROVAL. The vehicle can exit only after the admin approves it.")}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Vehicle number")}>
                <Input
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="MH12AB1234"
                />
              </Field>
              <Field label={t("Party")}>
                <Input value={party} onChange={(e) => setParty(e.target.value)} placeholder={t("Supplier / transporter")} />
              </Field>
            </div>
            <Field label={t("Material")}>
              <Input
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder={t("e.g. Cement OPC 53 (bulk)")}
              />
            </Field>
            {type === "OUTWARD" && (
              <Field label={t("Purpose (outward)")}>
                <Input
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder={t("e.g. Return of empty bags to vendor")}
                />
              </Field>
            )}
            <div className="grid grid-cols-3 gap-3">
              <Field label={t("Gross (kg)")}>
                <Input type="number" value={grossWeight} onChange={(e) => setGrossWeight(e.target.value)} placeholder="0" min="0" />
              </Field>
              <Field label={t("Tare (kg)")}>
                <Input type="number" value={tareWeight} onChange={(e) => setTareWeight(e.target.value)} placeholder="0" min="0" />
              </Field>
              <Field label={t("Net (kg)")}>
                <Input
                  type="number"
                  value={netWeight}
                  onChange={(e) => setNetWeight(e.target.value)}
                  placeholder={t("auto")}
                  min="0"
                />
              </Field>
            </div>
            {computedNet != null && (
              <p className="text-[11px] text-muted-foreground/70">{t("Net auto-filled: gross − tare from the weighbridge slip.")}</p>
            )}
            <Button
              onClick={registerPass}
              disabled={busy || !passValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Registering...") : type === "INWARD" ? t("Register inward pass") : t("Send outward pass for approval")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t("Read-only view: gate passes are registered by the CEO, Finance or Manager at the weighbridge.")}
          </p>
        )
      }
      history={
        data.gatePasses.length === 0 ? (
          <div className="p-10 text-center">
            <Truck className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No gate passes yet. Register the first vehicle at the weighbridge.")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {data.gatePasses.map((r) => {
              const net = netOf(r);
              const pendingOut = r.type === "OUTWARD" && r.status === "PENDING_APPROVAL";
              return (
                <li key={r.id} className="px-4 py-3 hover:bg-muted">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-foreground">{r.passNumber}</p>
                        <span
                          className={`text-[10px] font-medium rounded-full px-2 py-0.5 ${TYPE_STYLES[r.type] ?? "bg-muted text-muted-foreground border border-border"}`}
                        >
                          {r.type}
                        </span>
                      </div>
                      <p className="text-sm text-foreground mt-0.5">
                        <span className="font-medium">{r.vehicleNumber}</span>
                        <span className="text-muted-foreground/70"> &bull; </span>
                        {r.party}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {r.material}
                        {r.purpose ? ` - ${r.purpose}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 tabular-nums flex flex-wrap gap-x-3">
                        <span>{t("Gross:")} {r.grossWeight != null ? `${r.grossWeight.toLocaleString("en-IN")} kg` : "-"}</span>
                        <span>{t("Tare:")} {r.tareWeight != null ? `${r.tareWeight.toLocaleString("en-IN")} kg` : "-"}</span>
                        <span className="font-medium text-foreground">
                          {t("Net:")} {net != null ? `${net.toLocaleString("en-IN")} kg` : "-"}
                        </span>
                      </p>
                      {pendingOut && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                          {t("Pending approval - the vehicle exits only after the admin approves it.")}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <StatusBadge status={r.status} />
                      <p className="text-[11px] text-muted-foreground/70">{fmtDateTime(r.createdAt)}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      }
    />
  );
}
