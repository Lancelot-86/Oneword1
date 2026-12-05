// Entry for the static GitHub Pages build (vite.pages.config.ts). Same app, no server.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { OneWordApp } from "./components/oneword/App";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <OneWordApp />
  </StrictMode>,
);
