import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { resetDemoData } from "@/lib/api";
import "./reset.css";

/** Top-bar action that restores the seed data of the mock API, after a confirmation in a dialog. */
export function ResetDemoButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    try { await resetDemoData(); setOpen(false); } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button type="button" className="shell-info shell-reset" aria-label={t("shell.reset")} title={t("shell.reset")} onClick={() => setOpen(true)}>
        <i aria-hidden="true">↺</i><span>{t("shell.reset")}</span>
      </button>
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
