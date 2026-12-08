"use client";

import { useCallback, useEffect, useState } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Building2, KeyRound, Pencil, Trash2, Truck, FolderKanban } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Field } from "@/components/app/sections/workbench";

type VendorRow = {
  id: string;
  name: string;
  category: string;
  gstin?: string | null;
  pan?: string | null;
  phone?: string | null;
  contactPerson?: string | null;
  paymentTerms?: string | null;
  active: boolean;
  portalUsername?: string | null;
  createdAt: string;
};

type ProjectRow = { id: string; name: string; code: string };

const VENDOR_CATEGORIES = [
  "Material Supplier",
  "Machinery Renter",
  "Labor Contractor",
  "Sub-Contractor",
  "Transport & Logistics",
] as const;

const PAYMENT_TERMS = ["Immediate", "7 days", "15 days", "30 days", "45 days"] as const;

/**
 * VENDOR PARTNER ACCOUNTS (All Accounts & Logins section)
 * Everything about a vendor partner's account in one place: create the vendor
 * (with a Vendor App login right away), edit details, reset or revoke the
 * login, set which projects the vendor supplies to, deactivate or delete.
 */
export function VendorAccounts({ isGst }: { isGst: boolean }) {
  const t = useT();
  const [vendors, setVendors] = useState<VendorRow[] | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [links, setLinks] = useState<Record<string, { id: string; name: string }[]>>({});
  const [busy, setBusy] = useState(false);

  // Add vendor form
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(VENDOR_CATEGORIES[0]);
  const [phone, setPhone] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<string>(PAYMENT_TERMS[0]);
  const [gstin, setGstin] = useState("");
  const [withLogin, setWithLogin] = useState(true);
  const [portalUsername, setPortalUsername] = useState("");
  const [portalPassword, setPortalPassword] = useState("");

  // Dialogs
  const [granting, setGranting] = useState<VendorRow | null>(null);
  const [grantUsername, setGrantUsername] = useState("");
  const [grantPassword, setGrantPassword] = useState("");
  const [assigning, setAssigning] = useState<VendorRow | null>(null);
  const [assignIds, setAssignIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<VendorRow | null>(null);
  const [editForm, setEditForm] = useState({ name: "", category: "", phone: "", contactPerson: "", paymentTerms: PAYMENT_TERMS[0] as string, gstin: "" });
  const [deleting, setDeleting] = useState<VendorRow | null>(null);

  const load = useCallback(async () => {
    try {
      const [v, p] = await Promise.all([
        api<{ vendors: VendorRow[] }>("/api/vendors"),
        api<{ projects: ProjectRow[] }>("/api/projects").catch(() => ({ projects: [] as ProjectRow[] })),
      ]);
      setVendors(v.vendors);
      setProjects(p.projects ?? []);
      const linkEntries = await Promise.all(
        v.vendors.map(async (vendor) => {
          try {
            const d = await api<{ projects: { id: string; name: string }[] }>(`/api/vendors/projects?vendorId=${vendor.id}`);
            return [vendor.id, d.projects] as const;
          } catch {
            return [vendor.id, [] as { id: string; name: string }[]] as const;
          }
        }),
      );
      const map: Record<string, { id: string; name: string }[]> = {};
      for (const [vid, rows] of linkEntries) map[vid] = rows;
      setLinks(map);
    } catch {
      toast.error(t("Could not load vendor accounts"));
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  async function createVendor() {
    setBusy(true);
    try {
      await api("/api/vendors", {
        method: "POST",
        body: JSON.stringify({
          name,
          category,
          phone: phone.trim() || undefined,
          contactPerson: contactPerson.trim() || undefined,
          paymentTerms,
          ...(isGst && gstin.trim() ? { gstin: gstin.trim() } : {}),
          ...(withLogin && portalUsername.trim() && portalPassword.length >= 4
            ? { portalUsername: portalUsername.trim(), portalPassword }
            : {}),
        }),
      });
      toast.success(t("Vendor account created"));
      setName("");
      setPhone("");
      setContactPerson("");
      setGstin("");
      setPortalUsername("");
      setPortalPassword("");
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not create the vendor account"));
    } finally {
      setBusy(false);
    }
  }

  async function saveGrant() {
    if (!granting) return;
    try {
      await api("/api/vendors/portal-accounts", {
        method: "POST",
        body: JSON.stringify({ vendorId: granting.id, username: grantUsername.trim(), password: grantPassword }),
      });
      toast.success(`${granting.name}: ${t("Vendor App login saved")}`);
      setGranting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not save the login"));
    }
  }

  async function revokeLogin(v: VendorRow) {
    try {
      await api(`/api/vendors/portal-accounts?vendorId=${v.id}`, { method: "DELETE" });
      toast.success(`${v.name}: ${t("Vendor App login revoked")}`);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not revoke the login"));
    }
  }

  function openAssign(v: VendorRow) {
    setAssigning(v);
    setAssignIds(new Set((links[v.id] ?? []).map((p) => p.id)));
  }

  async function saveAssign() {
    if (!assigning) return;
    try {
      await api("/api/vendors/projects", {
        method: "PATCH",
        body: JSON.stringify({ vendorId: assigning.id, projectIds: [...assignIds] }),
      });
      toast.success(`${assigning.name}: ${t("project list updated")}`);
      setAssigning(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the project list"));
    }
  }

  function openEdit(v: VendorRow) {
    setEditing(v);
    setEditForm({
      name: v.name,
      category: v.category,
      phone: v.phone ?? "",
      contactPerson: v.contactPerson ?? "",
      paymentTerms: v.paymentTerms ?? PAYMENT_TERMS[0],
      gstin: v.gstin ?? "",
    });
  }

  async function saveEdit() {
    if (!editing) return;
    try {
      await api("/api/vendors", {
        method: "PATCH",
        body: JSON.stringify({
          vendorId: editing.id,
          name: editForm.name.trim(),
          category: editForm.category,
          phone: editForm.phone.trim(),
          contactPerson: editForm.contactPerson.trim(),
          paymentTerms: editForm.paymentTerms,
          ...(isGst ? { gstin: editForm.gstin.trim() } : {}),
        }),
      });
      toast.success(t("Vendor updated"));
      setEditing(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the vendor"));
    }
  }

  async function toggleActive(v: VendorRow) {
    try {
      await api("/api/vendors", { method: "PATCH", body: JSON.stringify({ vendorId: v.id, active: !v.active }) });
      toast.success(v.active ? `${v.name}: ${t("deactivated")}` : `${v.name}: ${t("activated")}`);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not update the vendor"));
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await api(`/api/vendors?vendorId=${deleting.id}`, { method: "DELETE" });
      toast.success(t("Vendor account deleted"));
      setDeleting(null);
      load();
    } catch (e) {
      toast.error(e instanceof ApiCallError ? e.message : t("Could not delete the vendor"));
    }
  }

  const valid =
    name.trim().length >= 2 &&
    (!withLogin || (portalUsername.trim().length >= 3 && portalPassword.length >= 4));

  return (
    <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)] items-start">
      {/* Add vendor account */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden lg:sticky lg:top-20">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-800" />
            {t("Add vendor account")}
          </p>
        </div>
        <div className="p-4 space-y-4 max-h-[calc(100dvh-220px)] overflow-y-auto scroll-slim">
          <Field label={t("Vendor name")}>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. Bhor Agency")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Category")}>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="w-full" aria-label={t("Category")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VENDOR_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{t(c)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("Payment terms")}>
              <Select value={paymentTerms} onValueChange={setPaymentTerms}>
                <SelectTrigger className="w-full" aria-label={t("Payment terms")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_TERMS.map((p) => (
                    <SelectItem key={p} value={p}>{t(p)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Phone")}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t("e.g. 98765 43210")} inputMode="tel" />
            </Field>
            <Field label={t("Contact person")}>
              <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder={t("e.g. Ramesh Bhor")} />
            </Field>
          </div>
          {isGst && (
            <Field label={t("GSTIN")}>
              <Input
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                placeholder="22AAAAA0000A1Z5"
                className="font-mono text-sm"
              />
            </Field>
          )}

          <div className="rounded-lg border border-border px-3 py-2.5 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>
                <span className="block text-sm font-medium">{t("Create Vendor App login now")}</span>
                <span className="block text-xs text-muted-foreground">{t("The vendor signs in at /login/vendor and receives material requests on their app.")}</span>
              </span>
              <Switch checked={withLogin} onCheckedChange={setWithLogin} aria-label={t("Create Vendor App login now")} />
            </label>
            {withLogin && (
              <div className="space-y-3 pt-1">
                <Field label={t("Portal username")}>
                  <Input
                    value={portalUsername}
                    onChange={(e) => setPortalUsername(e.target.value.toLowerCase())}
                    placeholder={t("e.g. sharma.traders")}
                    autoComplete="off"
                  />
                </Field>
                <Field label={t("Temporary password")}>
                  <Input
                    type="password"
                    value={portalPassword}
                    onChange={(e) => setPortalPassword(e.target.value)}
                    placeholder={t("Min 4 characters")}
                    autoComplete="new-password"
                  />
                </Field>
              </div>
            )}
          </div>

          <Button onClick={createVendor} disabled={busy || !valid} className="w-full h-11 bg-blue-800 hover:bg-blue-900">
            {busy ? t("Creating...") : t("Create vendor account")}
          </Button>
        </div>
      </div>

      {/* Vendor accounts list */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden min-w-0">
        <div className="px-4 py-3 border-b border-border/60 bg-muted/60 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-foreground flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            {t("Vendor partner accounts")}
            {vendors && (
              <span className="rounded-full bg-muted text-muted-foreground text-[11px] font-medium px-2 py-0.5">
                {vendors.length}
              </span>
            )}
          </p>
        </div>
        <div className="max-h-[calc(100dvh-210px)] overflow-y-auto scroll-slim">
          {vendors === null ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
            </div>
          ) : vendors.length === 0 ? (
            <div className="p-10 text-center">
              <Truck className="h-8 w-8 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("No vendor accounts yet. Add your suppliers with their Vendor App logins on the left.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {vendors.map((v) => {
                const vProjects = links[v.id] ?? [];
                return (
                  <li key={v.id} className="px-4 py-3.5 hover:bg-muted">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`h-2 w-2 rounded-full ${v.active ? "bg-emerald-500" : "bg-red-400"}`}
                            aria-hidden="true"
                          />
                          <p className="text-sm font-medium text-foreground truncate">{v.name}</p>
                          <span className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {t(v.category)}
                          </span>
                          {v.portalUsername ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              <KeyRound className="h-3 w-3" /> @{v.portalUsername}
                            </span>
                          ) : (
                            <span className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                              {t("No app login")}
                            </span>
                          )}
                          {!v.active && (
                            <span className="rounded-full bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:text-red-300">
                              {t("Deactivated")}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
                          {v.phone && <span>{v.phone}</span>}
                          {v.contactPerson && <span>{v.contactPerson}</span>}
                          {v.paymentTerms && <span>{t("Terms:")} {t(v.paymentTerms)}</span>}
                          {isGst && v.gstin && <span className="font-mono">{v.gstin}</span>}
                          <span>{t("Added")} {fmtDate(v.createdAt)}</span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1.5 flex items-center flex-wrap gap-1.5">
                          <FolderKanban className="h-3 w-3 shrink-0" />
                          {vProjects.length === 0 ? (
                            <span className="italic text-muted-foreground/70">{t("No project links set")}</span>
                          ) : (
                            vProjects.map((p) => (
                              <span key={p.id} className="rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] text-muted-foreground truncate max-w-44" title={p.name}>
                                {p.name}
                              </span>
                            ))
                          )}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            onClick={() => {
                              setGranting(v);
                              setGrantUsername(v.portalUsername ?? "");
                              setGrantPassword("");
                            }}
                            aria-label={`${t("Vendor App login for")} ${v.name}`}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span className="hidden lg:inline ml-1">{v.portalUsername ? t("Reset login") : t("Grant login")}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            onClick={() => openAssign(v)}
                            aria-label={`${t("Projects for")} ${v.name}`}
                          >
                            <FolderKanban className="h-3.5 w-3.5" />
                            <span className="hidden lg:inline ml-1">{t("Projects")}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2"
                            onClick={() => openEdit(v)}
                            aria-label={`${t("Edit")} ${v.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-amber-700 dark:text-amber-400"
                            onClick={() => toggleActive(v)}
                          >
                            {v.active ? t("Deactivate") : t("Activate")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                            onClick={() => setDeleting(v)}
                            aria-label={`${t("Delete")} ${v.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        {v.portalUsername && (
                          <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-muted-foreground" onClick={() => revokeLogin(v)}>
                            {t("Revoke app login")}
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Grant / reset login dialog */}
      <Dialog open={!!granting} onOpenChange={(o) => !o && setGranting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              {granting?.portalUsername ? t("Reset Vendor App login") : t("Grant Vendor App access")}
            </DialogTitle>
            <DialogDescription>
              {granting?.name} · {t("the vendor signs in at")} /login/vendor
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <Field label={t("Portal username")} hint={t("Unique across all vendors. Lowercase letters, numbers, dots.")}>
              <Input
                value={grantUsername}
                onChange={(e) => setGrantUsername(e.target.value.toLowerCase())}
                autoComplete="off"
              />
            </Field>
            <Field label={granting?.portalUsername ? t("New password") : t("Temporary password")}>
              <Input
                type="password"
                value={grantPassword}
                onChange={(e) => setGrantPassword(e.target.value)}
                placeholder={t("Min 4 characters")}
                autoComplete="new-password"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setGranting(null)}>{t("Cancel")}</Button>
              <Button
                onClick={saveGrant}
                disabled={grantUsername.trim().length < 3 || grantPassword.length < 4}
                className="bg-blue-800 hover:bg-blue-900"
              >
                {t("Save login")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign projects dialog */}
      <Dialog open={!!assigning} onOpenChange={(o) => !o && setAssigning(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderKanban className="h-5 w-5 text-primary" /> {t("Projects this vendor supplies to")}
            </DialogTitle>
            <DialogDescription>{assigning?.name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            {projects.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">{t("No projects yet.")}</p>
            ) : (
              <div className="rounded-lg border border-border divide-y divide-border/60 max-h-64 overflow-y-auto">
                {projects.map((p) => (
                  <label key={p.id} className="flex items-center gap-3 px-3 py-2 hover:bg-muted cursor-pointer">
                    <Checkbox
                      checked={assignIds.has(p.id)}
                      onCheckedChange={(c) =>
                        setAssignIds((s) => {
                          const next = new Set(s);
                          if (c) next.add(p.id);
                          else next.delete(p.id);
                          return next;
                        })
                      }
                      aria-label={`${assigning?.name} -> ${p.name}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium truncate">{p.name}</span>
                      <span className="block text-[11px] text-muted-foreground">{p.code}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setAssigning(null)}>{t("Cancel")}</Button>
              <Button onClick={saveAssign} className="bg-blue-800 hover:bg-blue-900">{t("Save project list")}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit vendor dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" /> {t("Edit vendor account")}
            </DialogTitle>
            <DialogDescription>{editing?.portalUsername ? `@${editing.portalUsername}` : undefined}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <Field label={t("Vendor name")}>
              <Input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Category")}>
                <Select
                  value={editForm.category}
                  onValueChange={(v) => setEditForm((f) => ({ ...f, category: v }))}
                >
                  <SelectTrigger className="w-full" aria-label={t("Category")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VENDOR_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{t(c)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("Payment terms")}>
                <Select
                  value={editForm.paymentTerms}
                  onValueChange={(v) => setEditForm((f) => ({ ...f, paymentTerms: v }))}
                >
                  <SelectTrigger className="w-full" aria-label={t("Payment terms")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_TERMS.map((p) => (
                      <SelectItem key={p} value={p}>{t(p)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Phone")}>
                <Input value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} inputMode="tel" />
              </Field>
              <Field label={t("Contact person")}>
                <Input value={editForm.contactPerson} onChange={(e) => setEditForm((f) => ({ ...f, contactPerson: e.target.value }))} />
              </Field>
            </div>
            {isGst && (
              <Field label={t("GSTIN")}>
                <Input
                  value={editForm.gstin}
                  onChange={(e) => setEditForm((f) => ({ ...f, gstin: e.target.value.toUpperCase() }))}
                  className="font-mono text-sm"
                />
              </Field>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>{t("Cancel")}</Button>
              <Button onClick={saveEdit} disabled={editForm.name.trim().length < 2} className="bg-blue-800 hover:bg-blue-900">
                {t("Save changes")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{deleting ? `${t("Delete")} ${deleting.name}?` : ""}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("The vendor account and its app login are removed. Vendors with material requests cannot be deleted - deactivate them instead. This action is audit-logged.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {t("Delete vendor")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
