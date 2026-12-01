import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resetDemoData } from "@/lib/api";
import { signInDefault } from "@/lib/session";
import "./reset.css";

/** The confirmation dialog that restores the seed data of the mock API and returns to the default person (#145). */
export function ResetDemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try { await resetDemoData(); signInDefault(); onOpenChange(false); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rs-dialog" role="alertdialog">
        <DialogTitle className="rs-title">{t("shell.resetTitle")}</DialogTitle>
        <DialogDescription className="rs-body">{t("shell.resetBody")}</DialogDescription>
        <div className="rs-actions">
          <DialogClose asChild><Button>{t("shell.resetCancel")}</Button></DialogClose>
          <Button variant="primary" disabled={busy} onClick={confirm}>{t("shell.resetConfirm")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
