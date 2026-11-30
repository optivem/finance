import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { IntegrationsDiagram } from "@/screens/integrations/IntegrationsDiagram";

/** The (i) button beside the home title: opens the integrations diagram (#81) in a dialog. Esc or a tap outside closes it. */
export function IntegrationsInfo() {
  const { t } = useTranslation("integrations");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button type="button" className="home-info" aria-label={t("info")} title={t("info")} onClick={() => setOpen(true)}>
        <span aria-hidden="true">i</span>
      </button>
      <DialogContent className="ig-dialog">
        <div className="tp-head">
          <DialogTitle asChild><h2>{t("title")}</h2></DialogTitle>
          <div className="tp-tools"><DialogClose className="tp-close" aria-label={t("close")}>✕</DialogClose></div>
        </div>
        <div className="ig-dialog-body">
          <DialogDescription className="ig-lead">{t("lead")}</DialogDescription>
          <IntegrationsDiagram idBase="ig-dlg" onNavigate={() => setOpen(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
