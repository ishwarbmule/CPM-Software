"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiCallError, fmtDate } from "@/lib/client";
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
import { Building2, Search } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field, Workbench, canDecide, isAuditorOf, type SectionProps } from "./workbench";

type VendorRow = {
  id: string;
  name: string;
  category: string;
  gstin?: string | null;
  pan?: string | null;
  phone?: string | null;
  paymentTerms?: string | null;
  bankDetails?: string | null;
  createdAt: string;
};

type VendorsResponse = { vendors: VendorRow[] };

const VENDOR_CATEGORIES = [
  "Material Supplier",
  "Machinery Renter",
  "Labor Contractor",
  "Sub-Contractor",
  "Transport & Logistics",
] as const;

const PAYMENT_TERMS = ["Immediate", "7 days", "15 days", "30 days", "45 days"] as const;

/** SECTION: Vendor Directory (firm-level master). Left = register vendor, right = searchable directory. */
export function VendorDirectorySection({ session, taxType }: SectionProps) {
  const t = useT();
  const readOnly = isAuditorOf(session);
  const canAdd = canDecide(session); // /api/vendors POST allows CEO & FINANCE only
  const isGst = taxType === "GST";

  const [vendors, setVendors] = useState<VendorRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  // Add-vendor form
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(VENDOR_CATEGORIES[0]);
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<string>(PAYMENT_TERMS[0]);

  const load = useCallback(async () => {
    try {
      const d = await api<VendorsResponse>("/api/vendors");
      setVendors(d.vendors);
    } catch {
      toast.error(t("Could not load the vendor directory"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveVendor() {
    setBusy(true);
    try {
      await api("/api/vendors", {
        method: "POST",
        body: JSON.stringify({
          name,
          category,
          gstin: isGst && gstin.trim() ? gstin.trim() : undefined,
          pan: pan.trim() || undefined,
          phone: phone.trim() || undefined,
          paymentTerms,
        }),
      });
      toast.success(t("Vendor added to the directory"));
      setName("");
      setGstin("");
      setPan("");
      setPhone("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the vendor"));
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const rows = vendors ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((v) =>
      [v.name, v.category, v.phone, v.pan, v.gstin, v.paymentTerms]
        .filter(Boolean)
        .some((s) => String(s).toLowerCase().includes(q))
    );
  }, [vendors, query]);

  if (!vendors) {
    return (
      <div className="grid gap-5 lg:grid-cols-[400px_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  const nameValid = name.trim().length >= 2;

  return (
    <Workbench
      formTitle={t("Register a vendor")}
      historyTitle={t("Vendor directory")}
      historyCount={filtered.length}
      historyActions={
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-muted-foreground/70 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search vendors...")}
            aria-label="Search vendor directory"
            className="h-8 w-40 sm:w-52 pl-8 text-xs bg-card"
          />
        </div>
      }
      form={
        canAdd ? (
          <div className="space-y-4">
            <Field label={t("Vendor name")}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("e.g. Bhor Agency")}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Category")}>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t("Pick a category")} />
                  </SelectTrigger>
                  <SelectContent>
                    {VENDOR_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Payment terms")}>
                <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TERMS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {t(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Phone")}>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("e.g. 98765 43210")}
                />
              </Field>
              <Field label={t("PAN")}>
                <Input
                  value={pan}
                  onChange={(e) => setPan(e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="font-mono text-sm"
                />
              </Field>
            </div>
            {isGst && (
              <Field label={t("GSTIN")} hint={t("From the vendor's registration certificate.")}>
                <Input
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  placeholder="22AAAAA0000A1Z5"
                  className="font-mono text-sm"
                />
              </Field>
            )}
            <Button
              onClick={saveVendor}
              disabled={busy || !nameValid}
              className="w-full h-11 bg-blue-800 hover:bg-blue-900"
            >
              {busy ? t("Saving...") : t("Add vendor")}
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {readOnly
              ? t("Auditor view: the vendor register is maintained by the CEO or Finance team.")
              : t("Vendor registration is handled by the CEO or Finance team. You can browse the directory on the right.")}
          </p>
        )
      }
      history={
        vendors.length === 0 ? (
          <div className="p-10 text-center">
            <Building2 className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">
              {t("No vendors yet. Add your regular suppliers so POs, receipts and bills can reference them.")}
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Search className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">{t("No vendor matches \u201C{q}\u201D.").replace("{q}", query)}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {filtered.map((v) => (
              <li key={v.id} className="px-4 py-3 hover:bg-muted">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                      <span className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {t(v.category)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                      {v.phone && <span>{t("Phone:")} {v.phone}</span>}
                      {v.paymentTerms && <span>{t("Terms:")} {t(v.paymentTerms)}</span>}
                      <span>{t("Added")} {fmtDate(v.createdAt)}</span>
                    </p>
                    {(v.pan || (isGst && v.gstin)) && (
                      <p className="text-[11px] text-muted-foreground/70 mt-1 flex flex-wrap gap-x-3 font-mono">
                        {v.pan && <span>{t("PAN")} {v.pan}</span>}
                        {isGst && v.gstin && <span>{v.gstin}</span>}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )
      }
    />
  );
}
