import "@fontsource-variable/inter";
import "@/styles/overlay.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Companion } from "@/components/companion";
import { onStep } from "@/lib/tauri";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Companion subscribe={onStep} />
  </StrictMode>,
);
