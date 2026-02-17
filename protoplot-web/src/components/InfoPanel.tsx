/**
 * InfoPanel — right sidebar showing board specs, side indicator,
 * statistics, placed component list, cursor position, and color legend.
 */
import { usePerfboardStore } from "../store/boardStore";
import { CellType } from "../types";
import { COLORS } from "../constants";

export default function InfoPanel() {
  const s = usePerfboardStore;
  const rows = s((st) => st.rows);
  const cols = s((st) => st.cols);
  const widthCm = s((st) => st.widthCm);
  const heightCm = s((st) => st.heightCm);
  const activeSide = s((st) => st.activeSide);
  const sides = s((st) => st.sides);
  const components = s((st) => st.components);
  const cursorPos = s((st) => st.cursorPos);

  // ── Statistics ────────────────────────────────────────────────────────
  const grid = sides[activeSide].grid;
  const counts: Record<CellType, number> = {
    [CellType.EMPTY]: 0,
    [CellType.POWER]: 0,
    [CellType.GROUND]: 0,
    [CellType.SIGNAL]: 0,
    [CellType.TX]: 0,
    [CellType.RX]: 0,
    [CellType.COMPONENT]: 0,
  };
  for (const row of grid) for (const cell of row) counts[cell]++;

  const otherSide = activeSide === "front" ? "back" : "front";
  const otherWires = sides[otherSide].wires.length;
  const sideLabel = activeSide.toUpperCase();
  const wireCount = sides[activeSide].wires.length;

  // ── Cursor position ──────────────────────────────────────────────────
  const posRow = cursorPos ? cursorPos.row + 1 : "--";
  const posCol = cursorPos ? cursorPos.col + 1 : "--";
  const xCm = cursorPos ? (cursorPos.col * 0.254).toFixed(2) : "--.--";
  const yCm = cursorPos ? (cursorPos.row * 0.254).toFixed(2) : "--.--";

  const sectionClasses = "border-b border-gray-700 pb-3 mb-3";
  const labelClasses = "text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1";

  const legendItems: [string, string][] = [
    ["🔴 Power (+5-6V)", COLORS[CellType.POWER]],
    ["⚫ Ground (GND)", COLORS[CellType.GROUND]],
    ["🟡 Signal", COLORS[CellType.SIGNAL]],
    ["🟢 UART TX", COLORS[CellType.TX]],
    ["⚪ UART RX", COLORS[CellType.RX]],
    ["🔵 Component", COLORS[CellType.COMPONENT]],
  ];

  return (
    <aside className="w-56 min-w-[14rem] bg-gray-900 border-l border-gray-700 overflow-y-auto p-3 flex flex-col gap-0 text-gray-200 select-none shrink-0">
      {/* Board Specs */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Board Specs</div>
        <div className="text-xs space-y-0.5 text-gray-300">
          <div>Size: {widthCm}cm × {heightCm}cm</div>
          <div>Grid: {cols} × {rows} holes</div>
          <div>Pitch: 2.54mm (0.1")</div>
        </div>
      </div>

      {/* Side Indicator */}
      <div className={sectionClasses}>
        <div className={`text-sm font-bold ${activeSide === "front" ? "text-indigo-400" : "text-green-400"}`}>
          Viewing: {activeSide === "front" ? "FRONT (component side)" : "BACK (solder side)"}
        </div>
      </div>

      {/* Statistics */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Statistics [{sideLabel}]</div>
        <div className="text-xs space-y-0.5 text-gray-300 font-mono">
          <div>Power: {counts[CellType.POWER]}</div>
          <div>Ground: {counts[CellType.GROUND]}</div>
          <div>Signal: {counts[CellType.SIGNAL]}</div>
          <div>TX: {counts[CellType.TX]}</div>
          <div>RX: {counts[CellType.RX]}</div>
          <div>Component: {counts[CellType.COMPONENT]}</div>
          <div>Components: {components.length}</div>
          <div>Wires: {wireCount}</div>
          <div>Other side wires: {otherWires}</div>
        </div>
      </div>

      {/* Placed Components */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Placed Components</div>
        <div className="max-h-40 overflow-y-auto border border-gray-700 rounded bg-gray-800 text-xs">
          {components.length === 0 ? (
            <div className="p-2 text-gray-500 italic">None</div>
          ) : (
            components.map((comp, i) => (
              <div
                key={i}
                className="flex items-center justify-between px-2 py-1 hover:bg-gray-700 cursor-default border-b border-gray-700 last:border-b-0"
              >
                <span>
                  {i + 1}. {comp.name} @ ({comp.row + 1},{comp.col + 1})
                </span>
                <button
                  className="text-red-400 hover:text-red-300 text-[10px] px-1 cursor-pointer"
                  title="Remove"
                  onClick={() => {
                    const st = usePerfboardStore.getState();
                    st.pushUndo();
                    st.removeComponent(i);
                  }}
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Cursor Position */}
      <div className={sectionClasses}>
        <div className={labelClasses}>Cursor Position</div>
        <div className="text-xs text-gray-300">
          <div>Row: {posRow}, Col: {posCol}</div>
          <div>X: {xCm}cm, Y: {yCm}cm</div>
        </div>
      </div>

      {/* Legend */}
      <div>
        <div className={labelClasses}>Legend</div>
        <div className="space-y-1">
          {legendItems.map(([text, color]) => (
            <div key={text} className="flex items-center gap-2 text-xs">
              <span
                className="inline-block w-3.5 h-3.5 rounded-sm border border-gray-600"
                style={{ backgroundColor: color }}
              />
              {text}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
