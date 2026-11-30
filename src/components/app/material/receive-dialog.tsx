"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiCallError, uploadFile } from "@/lib/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Camera, PackageCheck, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";

export type ReceiveDialogRequest = {
  id: string;
  materialName: string;
  qty: number;
  unit: string;
};

/**
 * Shared "Receive material" dialog used by the site engineer app and the admin
 * material section. Confirms a vendor delivery with unloading photos; no pricing.
 */
export function ReceiveMaterialDialog({
  open,
  onOpenChange,
  request,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  request: ReceiveDialogRequest | null;
  onDone: () => void;
}) {
  const t = useT();
  const [receivedQty, setReceivedQty] = useState("");
  const [qtyOk, setQtyOk] = useState(true);
  const [shortageNote, setShortageNote] = useState("");
  const [notes, setNotes] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Reset the form each time the dialog opens for a (possibly different) request.
  useEffect(() => {
    if (open && request) {
      setReceivedQty(String(request.qty));
      setQtyOk(true);
      setShortageNote("");
      setNotes("");
      setPhotos([]);
      setError(null);
    }
  }, [open, request]);

  async function pickPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading((n) => n + files.length);
    for (const file of Array.from(files)) {
      try {
        const res = await uploadFile(file);
        setPhotos((prev) => [...prev, res.url]);
      } catch (e) {
        setError(e instanceof ApiCallError ? e.message : t("Could not upload a photo. Retry."));
      } finally {
        setUploading((n) => Math.max(0, n - 1));
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit() {
    if (!request) return;
    setError(null);
    if (photos.length === 0) {
      setError(t("At least one unloading photo is required"));
      return;
    }
    if (!qtyOk && shortageNote.trim().length < 3) {
      setError(t("Describe the shortage when quantity is not correct"));
      return;
    }
    setBusy(true);
    try {
      await api(`/api/requests/material/${request.id}/receive`, {
        method: "POST",
        body: JSON.stringify({
          ...(receivedQty.trim() && Number(receivedQty) > 0 ? { receivedQty: Number(receivedQty) } : {}),
          qtyOk,
          ...(qtyOk ? {} : { shortageNote: shortageNote.trim() }),
          unloadPhotos: photos,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      });
      toast.success(`${t("Delivery received")}: ${request.materialName}`);
      onOpenChange(false);
      onDone();
    } catch (e) {
      setError(e instanceof ApiCallError ? e.message : t("Could not confirm the receipt. Retry."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            {t("Receive material at site")}
          </DialogTitle>
          <DialogDescription>
            {request ? `${request.materialName} - ${request.qty} ${request.unit} ${t("ordered")}` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="received-qty">{t("Received qty (optional)")}</Label>
              <Input
                id="received-qty"
                type="number"
                min="0"
                value={receivedQty}
                onChange={(e) => setReceivedQty(e.target.value)}
                placeholder={request ? String(request.qty) : "0"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qty-ok">{t("Quantity is correct")}</Label>
              <div className="flex h-10 items-center gap-2">
                <Switch id="qty-ok" checked={qtyOk} onCheckedChange={setQtyOk} />
                <span className="text-xs text-muted-foreground">{qtyOk ? t("Full quantity received") : t("Shortage")}</span>
              </div>
            </div>
          </div>

          {!qtyOk && (
            <div className="space-y-1.5">
              <Label htmlFor="shortage-note">
                <span className="inline-flex items-center gap-1 text-destructive">
                  <TriangleAlert className="h-3.5 w-3.5" /> {t("Shortage details (required)")}
                </span>
              </Label>
              <Textarea
                id="shortage-note"
                value={shortageNote}
                onChange={(e) => setShortageNote(e.target.value)}
                rows={2}
                placeholder={t("e.g. 12 bags torn / missing, informed driver at unloading")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="unload-photos">{t("Unloading photos (required)")}</Label>
            <label
              className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-3 text-sm text-muted-foreground hover:bg-muted"
              aria-disabled={uploading > 0}
            >
              <Camera className="h-4 w-4" />
              {uploading > 0 ? `${t("Uploading")} ${uploading} ${uploading > 1 ? t("photos") : t("photo")}...` : t("Take / choose unloading photos")}
              <input
                id="unload-photos"
                ref={fileRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => pickPhotos(e.target.files)}
              />
            </label>
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {photos.map((url) => (
                  <div key={url} className="relative">
                    <img src={url} alt="Unloading proof" className="h-20 w-20 rounded-md object-cover border border-border" />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => setPhotos((p) => p.filter((u) => u !== url))}
                      className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="receipt-notes">{t("Notes (optional)")}</Label>
            <Textarea
              id="receipt-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder={t("Anything the office should know about this delivery")}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("Cancel")}
          </Button>
          <Button
            onClick={submit}
            disabled={busy || uploading > 0 || photos.length === 0}
            className="bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            {busy ? t("Confirming...") : t("Confirm receipt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
