import { StrictMode, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./i18n";
import "./styles/index.css";
import { Shell } from "./shell/Shell";
import { screens } from "./router-data";

const routes = screens.map((s) => ({ ...s, Component: lazy(s.load) }));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            {routes.map((r) => <Route key={r.slug} path={r.path} element={<r.Component />} />)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
    </BrowserRouter>
  </StrictMode>,
);
