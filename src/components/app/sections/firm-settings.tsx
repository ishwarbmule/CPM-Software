"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiCallError, fmtDate } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, KeyRound, Save, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, type SectionProps } from "./workbench";

type FirmProfile = {
  id: string;
  name: string;
  taxType: string;
  gstin: string | null;
  pan: string | null;
  state: string | null;
  exemptionReason: string | null;
  exemptionReference: string | null;
  address: string | null;
  createdAt: string;
};

/**
 * SECTION: firm profile & security.
 * - CEO can edit the firm details (admin panel -> Firm Details embeds this too).
 * - Every signed-in member gets a self-service password change here.
 * - Tax treatment is fixed at registration: all ledger records depend on it.
 */
export function FirmSettingsSection({ session, taxType }: SectionProps) {
  const t = useT();
  const [firm, setFirm] = useState<FirmProfile | null>(null);
  const [draft, setDraft] = useState<Partial<FirmProfile>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<{ firm: FirmProfile }>("/api/firms");
      setFirm(d.firm);
      setDraft({
        name: d.firm.name,
        gstin: d.firm.gstin ?? "",
        pan: d.firm.pan ?? "",
        state: d.firm.state ?? "",
        exemptionReason: d.firm.exemptionReason ?? "",
        exemptionReference: d.firm.exemptionReference ?? "",
        address: d.firm.address ?? "",
      });
    } catch {
      toast.error(t("Could not load the firm profile"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveFirm() {
    setSaving(true);
    try {
      const body: Record<string, string> = {};
      if (draft.name !== undefined) body.name = draft.name;
      if (draft.gstin !== undefined) body.gstin = draft.gstin ?? "";
      if (draft.pan !== undefined) body.pan = draft.pan ?? "";
      if (draft.state !== undefined) body.state = draft.state ?? "";
      if (draft.exemptionReason !== undefined) body.exemptionReason = draft.exemptionReason ?? "";
      if (draft.exemptionReference !== undefined) body.exemptionReference = draft.exemptionReference ?? "";
      if (draft.address !== undefined) body.address = draft.address ?? "";
      await api("/api/firms", { method: "PATCH", body: JSON.stringify(body) });
      toast.success(t("Firm details updated"));
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the firm details"));
    } finally {
      setSaving(false);
    }
  }

  // ---- loading state ----
  if (!firm) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  const isCeo = session.user?.role === "CEO";
  const isGst = (firm.taxType || taxType) === "GST";
  const set = (k: keyof FirmProfile, v: string) => setDraft((f) => ({ ...f, [k]: v }));
  const firmValid = (draft.name?.length ?? 0) >= 2 && (isGst ? true : true);

  return (
    <Workbench
      formTitle={isCeo ? t("Edit firm details") : t("Firm profile settings")}
      historyTitle={t("Firm at a glance")}
      form={
        <div className="space-y-4">
          {isCeo ? (
            <>
              <Field label={t("Firm name")}>
                <Input value={draft.name ?? ""} onChange={(e) => set("name", e.target.value)} aria-label="Firm name" />
              </Field>
              <Field label={t("Tax treatment")} hint={t("Fixed at registration - every ledger record depends on it.")}>
                <Input
                  value={isGst ? t("GST registered") : t("Non-GST (exempt)")}
                  readOnly
                  disabled
                  aria-label="Tax treatment"
                />
              </Field>
              {isGst ? (
                <Field label={t("GSTIN")}>
                  <Input value={draft.gstin ?? ""} onChange={(e) => set("gstin", e.target.value)} aria-label="GSTIN" />
                </Field>
              ) : (
                <>
                  <Field label={t("PAN")}>
                    <Input value={draft.pan ?? ""} onChange={(e) => set("pan", e.target.value)} aria-label="PAN" />
                  </Field>
                  <Field label={t("Exemption reason")}>
                    <Input value={draft.exemptionReason ?? ""} onChange={(e) => set("exemptionReason", e.target.value)} aria-label="Exemption reason" />
                  </Field>
                  <Field label={t("Exemption reference")}>
                    <Input value={draft.exemptionReference ?? ""} onChange={(e) => set("exemptionReference", e.target.value)} aria-label="Exemption reference" />
                  </Field>
                </>
              )}
              <Field label={t("State")}>
                <Input value={draft.state ?? ""} onChange={(e) => set("state", e.target.value)} aria-label="State" />
              </Field>
              <Field label={t("Registered address")}>
                <Textarea value={draft.address ?? ""} onChange={(e) => set("address", e.target.value)} rows={2} aria-label="Registered address" />
              </Field>
              <Button onClick={saveFirm} disabled={saving || !firmValid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
                <Save className="h-4 w-4 mr-2" /> {saving ? t("Saving...") : t("Save firm details")}
              </Button>
            </>
          ) : (
            <>
              <Field label={t("Firm name")}><Input value={firm.name} readOnly disabled /></Field>
              <Field label={t("Tax treatment")}>
                <Input value={isGst ? t("GST registered") : t("Non-GST (exempt)")} readOnly disabled />
              </Field>
              <Field label={isGst ? t("GSTIN") : t("PAN")}>
                <Input value={(isGst ? firm.gstin : firm.pan) ?? "-"} readOnly disabled />
              </Field>
              <Field label={t("State")}><Input value={firm.state ?? "-"} readOnly disabled /></Field>
              <Field label={t("Registered address")}><Textarea value={firm.address ?? "-"} readOnly disabled rows={2} /></Field>
              <p className="text-[11px] text-muted-foreground/70">
                {t("Only the firm owner (CEO) can edit these details, from the Admin Panel or this page.")}
              </p>
            </>
          )}

          <div className="rounded-lg border border-border bg-muted/60 px-3 py-2.5 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
            <div className="text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">{t("Session security")}</p>
              <p className="mt-0.5">{t("Signed httpOnly cookie, 12 hour expiry, 5-attempt lockout.")}</p>
            </div>
          </div>
        </div>
      }
      history={
        <div className="p-4 space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-blue-950 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold text-foreground leading-tight">{firm.name}</p>
              <div className="mt-1.5">
                <Badge
                  className={
                    isGst
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 border border-emerald-500/30"
                      : "bg-muted text-foreground hover:bg-muted border border-border"
                  }
                >
                  {isGst ? t("GST Firm") : t("Non-GST (exempt)")}
                </Badge>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border divide-y divide-border/60">
            <InfoRow label={isGst ? t("GSTIN") : t("Tax ID (PAN)")} value={isGst ? (firm.gstin ?? "-") : (firm.pan ?? "-")} />
            {isGst ? null : <InfoRow label={t("Exemption reason")} value={firm.exemptionReason ?? "-"} />}
            <InfoRow label={t("State")} value={firm.state ?? "-"} />
            <InfoRow label={t("Address")} value={firm.address ?? "-"} multiline />
            <InfoRow label={t("Member since")} value={fmtDate(firm.createdAt)} />
            <InfoRow label={t("Scope")} value={isGst ? t("Registered for monthly tax filings") : t("Exempt from registration filings")} />
          </div>

          <p className="text-[11px] text-muted-foreground/70">
            {t("These details appear on invoices, vouchers and reports generated for this firm.")}
          </p>

          <ChangePasswordCard />
        </div>
      }
    />
  );
}

/** Self-service password change - available to every signed-in account. */
function ChangePasswordCard() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (next !== confirm) {
      toast.error(t("The new password and its confirmation do not match"));
      return;
    }
    setBusy(true);
    try {
      await api("/api/auth/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      toast.success(t("Password changed"));
      setCurrent("");
      setNext("");
      setConfirm("");
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not change the password"));
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-lg border border-border px-4 py-3 flex items-center gap-3 hover:bg-muted transition-colors text-left"
      >
        <span className="h-9 w-9 rounded-lg bg-blue-950 dark:bg-blue-900 text-white flex items-center justify-center shrink-0">
          <KeyRound className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">{t("Change my password")}</span>
          <span className="block text-xs text-muted-foreground">{t("Update your own sign-in password anytime")}</span>
        </span>
      </button>
    );
  }

  const valid = current.length > 0 && next.length >= 4 && next === confirm;

  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <p className="text-sm font-medium flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-blue-800" /> {t("Change my password")}
      </p>
      <Field label={t("Current password")}>
        <Input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
      </Field>
      <Field label={t("New password")} hint={t("At least 4 characters.")}>
        <Input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
      </Field>
      <Field label={t("Confirm new password")}>
        <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
        <Button size="sm" onClick={submit} disabled={busy || !valid} className="bg-blue-800 hover:bg-blue-900">
          {busy ? t("Changing...") : t("Change password")}
        </Button>
      </div>
    </div>
  );
}

function InfoRow({ label, value, multiline = false }: { label: string; value: string; multiline?: boolean }) {
  return (
    <div className="flex justify-between gap-4 px-4 py-2.5 text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className={`text-foreground font-medium text-right ${multiline ? "whitespace-pre-wrap break-words" : "truncate"}`}>
        {value}
      </span>
    </div>
  );
}
