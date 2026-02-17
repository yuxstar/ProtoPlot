/**
 * App — root layout with three-column design and global keyboard shortcuts.
 */
import { useEffect } from "react";
import BoardCanvas from "./components/BoardCanvas";
import ToolPanel from "./components/ToolPanel";
import InfoPanel from "./components/InfoPanel";
import StatusBar from "./components/StatusBar";
import CustomComponentDialog from "./components/CustomComponentDialog";
import ChangeDimensionsDialog from "./components/ChangeDimensionsDialog";
import { usePerfboardStore } from "./store/boardStore";

export default function App() {
  // ── Keyboard shortcuts (matches original Python bindings) ─────────
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      const s = usePerfboardStore.getState();
      const tag = (e.target as HTMLElement)?.tagName;
      // Don't intercept when typing in inputs
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      // Ctrl+Z / Ctrl+Y — undo / redo
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        s.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
        return;
      }

      // Escape — cancel wire / cancel component placement
      if (e.key === "Escape") {
        s.cancelWire();
        s.deselectComponent();
        return;
      }

      // b — toggle board side
      if (e.key === "b") {
        s.toggleSide();
        return;
      }

      // Component manipulation (only when a component is selected)
      if (s.selectedComponent !== null) {
        if (e.key === "h") {
          s.pushUndo();
          s.flipComponentH(s.selectedComponent);
          return;
        }
        if (e.key === "v") {
          s.pushUndo();
          s.flipComponentV(s.selectedComponent);
          return;
        }
        if (e.key === "r") {
          s.pushUndo();
          s.rotateComponentCW(s.selectedComponent);
          return;
        }
        if (e.key === "e") {
          s.pushUndo();
          s.rotateComponentCCW(s.selectedComponent);
          return;
        }
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#2b2b2b] text-gray-200 overflow-hidden">
      {/* Main three-column layout */}
      <div className="flex flex-1 min-h-0">
        <ToolPanel />
        <main className="flex-1 flex items-center justify-center p-2 min-w-0">
          <BoardCanvas />
        </main>
        <InfoPanel />
      </div>

      {/* Status bar */}
      <StatusBar />

      {/* Dialogs */}
      <CustomComponentDialog />
      <ChangeDimensionsDialog />
    </div>
  );
}
