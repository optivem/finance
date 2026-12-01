import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { store } from "@/i18n";
import { FIRST_VISIT } from "@/lib/demoVisit";

// The demo notice (#114): what is made up, what is simulated, that nothing is sent anywhere, that rules are simplified and
// not advice, what the demo is for, and that the data stays in this browser. A panel on the start screen and home (can be
// made smaller, never hidden) and the same text in a dialog from the "Demo" tag in the header on every screen.

const MIN_KEY = "demo-notice-min";

function NoticeText() {
  const { t } = useTranslation();
  return <ul className="dn-points">{(t("demo.points", { returnObjects: true }) as string[]).map((p) => <li key={p}>{p}</li>)}</ul>;
}

/** The notice panel. Made smaller it stays a one-line strip with "Read more". */
export function DemoNotice() {
  const { t } = useTranslation();
  const [min, setMin] = useState(() => { const v = store.get(MIN_KEY); return v === null ? !FIRST_VISIT : v === "1"; }); // one line from the second visit on (#138), unless chosen
  const toggle = (v: boolean) => { setMin(v); store.set(MIN_KEY, v ? "1" : "0"); };
  if (min) {
    return (
      <aside className="dn dn-min" aria-label={t("demo.title")} data-demo-notice="min">
        <p><b className="dn-tag">{t("demo.tag")}</b> {t("demo.strip")} <span className="dn-by">{t("demo.by")}</span></p>
        <Button variant="link" className="dn-btn" aria-expanded={false} onClick={() => toggle(false)}>{t("demo.more")}</Button>
      </aside>
    );
  }
  return (
    <aside className="dn" aria-labelledby="dn-title" data-demo-notice="full">
      <div className="dn-head">
        <h2 id="dn-title" className="dn-title"><b className="dn-tag">{t("demo.tag")}</b> {t("demo.title")}</h2>
        <Button variant="link" className="dn-btn" aria-expanded={true} onClick={() => toggle(true)}>{t("demo.less")}</Button>
      </div>
      <NoticeText />
      <p className="dn-by">{t("demo.by")}</p>
    </aside>
  );
}

/** The "Demo" tag in the header: opens the same notice in a dialog. */
export function DemoTag() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button type="button" className="shell-demo" aria-label={t("demo.tagLabel")} title={t("demo.tagLabel")} onClick={() => setOpen(true)} data-demo-tag>
        {t("demo.tag")}
      </button>
      <DialogContent className="rs-dialog dn-dialog">
        <DialogTitle className="rs-title">{t("demo.title")}</DialogTitle>
        <DialogDescription className="sr-only">{t("demo.strip")}</DialogDescription>
        <NoticeText />
        <p className="dn-by">{t("demo.by")}</p>
        <div className="rs-actions"><DialogClose asChild><Button variant="primary">{t("demo.close")}</Button></DialogClose></div>
      </DialogContent>
    </Dialog>
  );
}
