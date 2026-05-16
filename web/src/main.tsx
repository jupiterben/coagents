import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import "@xyflow/react/dist/style.css";
import { Dashboard } from "./app/Dashboard.js";
import { queryClient } from "./app/queryClient.js";
import "./styles.css";

declare global {
  interface Window {
    __devManagerRoot?: Root;
  }
}

const rootElement = document.getElementById("root") as HTMLElement;
const root = window.__devManagerRoot ?? createRoot(rootElement);
window.__devManagerRoot = root;

root.render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  </React.StrictMode>
);
