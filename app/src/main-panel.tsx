import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "@/styles/panel.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Panel } from "@/components/panel";
import { tauriDesktop } from "@/lib/tauri";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Panel desktop={tauriDesktop} />
  </StrictMode>,
);
