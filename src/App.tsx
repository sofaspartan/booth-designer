import { useEffect, useState } from "react";
import { BoothCanvas } from "./Scene";
import { deleteSelected, duplicateSelected, hydrate, redo, undo, useDesign } from "./store";
import { LeftPanel, RightPanel, Toolbar } from "./ui";

export default function App() {
  const [ready, setReady] = useState(false);
  useDesign();

  useEffect(() => {
    void hydrate().then(() => setReady(true));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!ready) {
    return <div className="loading">Loading designer…</div>;
  }

  return (
    <div className="app">
      <Toolbar />
      <div className="workspace">
        <LeftPanel />
        <BoothCanvas />
        <RightPanel />
      </div>
    </div>
  );
}
