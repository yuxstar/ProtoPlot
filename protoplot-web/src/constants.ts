/**
 * Constants matching the Python COLORS, CELL_LABELS, and board dimensions.
 */
import { CellType } from "./types";

export const COLORS: Record<CellType, string> = {
  [CellType.EMPTY]: "#f5f5dc",      // Beige (perfboard)
  [CellType.POWER]: "#ff4444",       // Red
  [CellType.GROUND]: "#333333",      // Black
  [CellType.SIGNAL]: "#ffcc00",      // Yellow
  [CellType.TX]: "#44aa44",          // Green
  [CellType.RX]: "#ffffff",          // White
  [CellType.COMPONENT]: "#4444ff",   // Blue
};

export const BACK_EMPTY_COLOR = "#dce8dc";

export const CELL_LABELS: Record<CellType, string> = {
  [CellType.EMPTY]: "",
  [CellType.POWER]: "+",
  [CellType.GROUND]: "-",
  [CellType.SIGNAL]: "S",
  [CellType.TX]: "T",
  [CellType.RX]: "R",
  [CellType.COMPONENT]: "C",
};

export const DEFAULT_ROWS = 36;
export const DEFAULT_COLS = 60;
export const CELL_SIZE = 12;       // pixels per cell
export const MARGIN = 30;          // canvas margin for coordinate labels

export const DEFAULT_WIDTH_CM = 15.0;
export const DEFAULT_HEIGHT_CM = 9.0;

export const MAX_UNDO = 50;

export const TOOL_ITEMS: { name: string; cellType: CellType; icon: string }[] = [
  { name: "Eraser",       cellType: CellType.EMPTY,     icon: "🧹" },
  { name: "Power (+V)",   cellType: CellType.POWER,     icon: "🔴" },
  { name: "Ground (GND)", cellType: CellType.GROUND,    icon: "⚫" },
  { name: "Signal",       cellType: CellType.SIGNAL,    icon: "🟡" },
  { name: "UART TX",      cellType: CellType.TX,        icon: "🟢" },
  { name: "UART RX",      cellType: CellType.RX,        icon: "⚪" },
  { name: "Component",    cellType: CellType.COMPONENT, icon: "🔵" },
];
