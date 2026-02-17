/**
 * ToolPanel — left sidebar with wire types, drawing modes, component templates,
 * component manipulation, view options, orientation, board side, and file ops.
 */
import { usePerfboardStore } from "../store/boardStore";
import { type DrawingMode, type SideName } from "../types";
import { TOOL_ITEMS } from "../constants";
import {
  esp32Template,
  piHeaderTemplate,
  screwTerminalTemplate,
  servoHeaderTemplate,
} from "../utils/components";
import { exportAscii, loadLayoutFromFile, saveLayout } from "../utils/fileIO";

export default function ToolPanel() {
  const s = usePerfboardStore;
  const currentTool = s((st) => st.currentTool);
  const drawingMode = s((st) => st.drawingMode);
  const activeSide = s((st) => st.activeSide);
  const showGridLines = s((st) => st.showGridLines);
  const showCoordinates = s((st) => st.showCoordinates);
  const showOtherSide = s((st) => st.showOtherSide);
  const selectedComponent = s((st) => st.selectedComponent);
  const rotation = s((st) => st.rotation);

  const orientationLabel: Record<number, string> = {
    0: "0° (Portrait)",
    90: "90° (Landscape)",
    180: "180° (Portrait)",
    270: "270° (Landscape)",
  };

  // ── Component placement helpers ──────────────────────────────────────
  function placeTemplate(tpl: ReturnType<typeof esp32Template>) {
    const st = usePerfboardStore.getState();
    st.cancelWire();
    st.setPendingComponent({ name: tpl.name, width: tpl.width, height: tpl.height, pins: tpl.pins });
    st.setStatus(`Click to place ${tpl.name} (${tpl.width}x${tpl.height}). Press Escape to cancel.`);
  }

  async function handleLoad() {
    const state = await loadLayoutFromFile();
    if (state) {
      const st = usePerfboardStore.getState();
      st.pushUndo();
      st.loadState(state);
    }
  }

  function handleSave() {
    const st = usePerfboardStore.getState();
    saveLayout({
      rows: st.rows,
      cols: st.cols,
      widthCm: st.widthCm,
      heightCm: st.heightCm,
      rotation: st.rotation,
      activeSide: st.activeSide,
      sides: st.sides,
      components: st.components,
    });
  }

  function handleExport() {
    const st = usePerfboardStore.getState();
    exportAscii({
      rows: st.rows,
      cols: st.cols,
      widthCm: st.widthCm,
      heightCm: st.heightCm,
      rotation: st.rotation,
      activeSide: st.activeSide,
      sides: st.sides,
      components: st.components,
    });
  }

  function handleClear() {
    if (confirm("Clear all (both sides)?")) {
      usePerfboardStore.getState().clearAll();
    }
  }

  // ── Render ───────────────────────────────────────────────────────────
  const sectionClasses = "border-b border-gray-700 pb-3 mb-3";
  const labelClasses = "text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1";
  const btnClasses =
    "w-full text-left px-2 py-1.5 rounded text-sm hover:bg-gray-700 transition-colors cursor-pointer";
  const btnActiveClasses = "bg-blue-900/60 text-blue-300";

  return (
    <aside className="w-52 min-w-[13rem] bg-gray-900 border-r border-gray-700 overflow-y-auto p-3 flex flex-col gap-0 text-gray-200 select-none shrink-0">
      {/* Wire Types */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Wire Types</div>
        {TOOL_ITEMS.map(({ name, cellType, icon }) => (
          <button
            key={cellType}
            className={`${btnClasses} ${currentTool === cellType ? btnActiveClasses : ""}`}
            onClick={() => usePerfboardStore.getState().setCurrentTool(cellType)}
          >
            {icon} {name}
          </button>
        ))}
      </div>

      {/* Drawing Mode */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Drawing Mode</div>
        {([
          ["wire", "Wire (point-to-point)"],
          ["select", "❐ Select (drag & drop)"],
        ] as [DrawingMode, string][]).map(([mode, label]) => (
          <button
            key={mode}
            className={`${btnClasses} ${drawingMode === mode ? btnActiveClasses : ""}`}
            onClick={() => usePerfboardStore.getState().setDrawingMode(mode)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Component Templates */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Components</div>
        <button className={btnClasses} onClick={() => placeTemplate(esp32Template())}>
          ESP32 DevKit
        </button>
        <button className={btnClasses} onClick={() => placeTemplate(servoHeaderTemplate())}>
          Servo Header (3-pin)
        </button>
        <button className={btnClasses} onClick={() => placeTemplate(screwTerminalTemplate())}>
          Screw Terminal (2-pin)
        </button>
        <button className={btnClasses} onClick={() => placeTemplate(piHeaderTemplate())}>
          Pi GPIO Header
        </button>
        <button
          className={btnClasses}
          onClick={() => usePerfboardStore.getState().setCustomDialogOpen(true)}
        >
          ✏ Custom Component…
        </button>
      </div>

      {/* Component Actions */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Component Actions</div>
        <button
          className={btnClasses}
          disabled={selectedComponent === null}
          onClick={() => {
            if (selectedComponent !== null) {
              const st = usePerfboardStore.getState();
              st.pushUndo();
              st.flipComponentH(selectedComponent);
            }
          }}
        >
          ↔ Flip Horizontal (H)
        </button>
        <button
          className={btnClasses}
          disabled={selectedComponent === null}
          onClick={() => {
            if (selectedComponent !== null) {
              const st = usePerfboardStore.getState();
              st.pushUndo();
              st.flipComponentV(selectedComponent);
            }
          }}
        >
          ↕ Flip Vertical (V)
        </button>
        <button
          className={btnClasses}
          disabled={selectedComponent === null}
          onClick={() => {
            if (selectedComponent !== null) {
              const st = usePerfboardStore.getState();
              st.pushUndo();
              st.rotateComponentCW(selectedComponent);
            }
          }}
        >
          ↻ Rotate CW (R)
        </button>
        <button
          className={btnClasses}
          disabled={selectedComponent === null}
          onClick={() => {
            if (selectedComponent !== null) {
              const st = usePerfboardStore.getState();
              st.pushUndo();
              st.rotateComponentCCW(selectedComponent);
            }
          }}
        >
          ↺ Rotate CCW (E)
        </button>
      </div>

      {/* View Options */}
      <div className={sectionClasses}>
        <div className={labelClasses}>View</div>
        <label className="flex items-center gap-2 text-sm py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={showGridLines}
            onChange={(e) => usePerfboardStore.getState().setShowGridLines(e.target.checked)}
            className="accent-blue-500"
          />
          Grid lines
        </label>
        <label className="flex items-center gap-2 text-sm py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={showCoordinates}
            onChange={(e) => usePerfboardStore.getState().setShowCoordinates(e.target.checked)}
            className="accent-blue-500"
          />
          Coordinates
        </label>
      </div>

      {/* Board Dimensions */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Board Dimensions</div>
        <button
          className={btnClasses}
          onClick={() => usePerfboardStore.getState().setDimensionsDialogOpen(true)}
        >
          📐 Change Dimensions…
        </button>
      </div>

      {/* Orientation */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Orientation</div>
        <div className="text-xs text-gray-400 mb-1">{orientationLabel[rotation] ?? `${rotation}°`}</div>
        <div className="flex gap-1">
          <button
            className="flex-1 text-sm px-2 py-1 bg-gray-800 rounded hover:bg-gray-700 transition-colors cursor-pointer"
            onClick={() => usePerfboardStore.getState().rotateBoardCCW()}
          >
            ↺ 90°
          </button>
          <button
            className="flex-1 text-sm px-2 py-1 bg-gray-800 rounded hover:bg-gray-700 transition-colors cursor-pointer"
            onClick={() => usePerfboardStore.getState().rotateBoardCW()}
          >
            ↻ 90°
          </button>
        </div>
        <button className={btnClasses} onClick={() => usePerfboardStore.getState().flipBoardH()}>
          🔄 Flip Horizontal
        </button>
        <button className={btnClasses} onClick={() => usePerfboardStore.getState().flipBoardV()}>
          🔃 Flip Vertical
        </button>
      </div>

      {/* Board Side */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Board Side (B)</div>
        {(["front", "back"] as SideName[]).map((side) => (
          <button
            key={side}
            className={`${btnClasses} ${activeSide === side ? btnActiveClasses : ""}`}
            onClick={() => usePerfboardStore.getState().setSide(side)}
          >
            {side === "front" ? "Front (component side)" : "Back (solder side)"}
          </button>
        ))}
        <label className="flex items-center gap-2 text-sm py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={showOtherSide}
            onChange={(e) => usePerfboardStore.getState().setShowOtherSide(e.target.checked)}
            className="accent-blue-500"
          />
          Show other side
        </label>
      </div>

      {/* File Ops */}
      <div>
        <div className={labelClasses}>File</div>
        <button className={btnClasses} onClick={handleSave}>💾 Save Layout</button>
        <button className={btnClasses} onClick={handleLoad}>📂 Load Layout</button>
        <button className={btnClasses} onClick={handleExport}>📋 Export ASCII</button>
        <button className={`${btnClasses} text-red-400`} onClick={handleClear}>🗑️ Clear All</button>
      </div>
    </aside>
  );
}
