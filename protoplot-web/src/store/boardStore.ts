/**
 * Zustand store for the Perfboard Wiring Planner.
 *
 * Holds all board + UI state with undo/redo via manual snapshot stacks.
 * Active-side grid/wires/labels are accessed via helpers that route to
 * state.sides[state.activeSide].
 */
import { create } from "zustand";
import {
  type BoardSide,
  type BoardState,
  CellType,
  type Component,
  type DrawingMode,
  type Pin,
  type SideName,
  type Wire,
} from "../types";
import {
  DEFAULT_COLS,
  DEFAULT_HEIGHT_CM,
  DEFAULT_ROWS,
  DEFAULT_WIDTH_CM,
  MAX_UNDO,
} from "../constants";
import { deepCloneBoardState, makeEmptySide } from "../utils/helpers";

// ─── Snapshot type (undo / redo) ───────────────────────────────────────────
type Snapshot = BoardState;

// ─── Store shape ───────────────────────────────────────────────────────────
export interface PerfboardStore extends BoardState {
  // UI state (not persisted / not part of snapshots)
  currentTool: CellType;
  drawingMode: DrawingMode;
  wireStart: [number, number] | null;
  isDrawingWire: boolean;
  pendingComponent: { name: string; width: number; height: number; pins: Pin[] } | null;
  selectedComponent: number | null;
  showGridLines: boolean;
  showCoordinates: boolean;
  showOtherSide: boolean;
  statusMessage: string;
  cursorPos: { row: number; col: number } | null;
  customDialogOpen: boolean;
  dimensionsDialogOpen: boolean;
  dragPreviewPos: [number, number] | null;

  // Derived helpers
  grid: () => CellType[][];
  wires: () => Wire[];
  labels: () => Record<string, string>;

  // Actions
  setCell: (row: number, col: number, cellType: CellType) => void;
  addWire: (wire: Wire) => void;
  deleteWireAt: (row: number, col: number) => boolean;
  addComponent: (comp: Component) => void;
  removeComponent: (idx: number) => void;
  moveComponent: (idx: number, newRow: number, newCol: number) => void;
  rotateComponentCW: (idx: number) => void;
  rotateComponentCCW: (idx: number) => void;
  flipComponentH: (idx: number) => void;
  flipComponentV: (idx: number) => void;
  canPlaceComponentAt: (comp: Component, newRow: number, newCol: number, selfIdx?: number | null) => boolean;
  isComponentCell: (row: number, col: number) => boolean;
  componentAt: (row: number, col: number) => number | null;

  // Board transforms
  rotateBoardCW: () => void;
  rotateBoardCCW: () => void;
  flipBoardH: () => void;
  flipBoardV: () => void;

  // Side
  setSide: (side: SideName) => void;
  toggleSide: () => void;

  // UI state setters
  setCurrentTool: (tool: CellType) => void;
  setDrawingMode: (mode: DrawingMode) => void;
  setWireStart: (pos: [number, number] | null) => void;
  setIsDrawingWire: (v: boolean) => void;
  setPendingComponent: (pc: PerfboardStore["pendingComponent"]) => void;
  setSelectedComponent: (idx: number | null) => void;
  setShowGridLines: (v: boolean) => void;
  setShowCoordinates: (v: boolean) => void;
  setShowOtherSide: (v: boolean) => void;
  setStatus: (msg: string) => void;
  setCursorPos: (pos: { row: number; col: number } | null) => void;
  setCustomDialogOpen: (v: boolean) => void;
  setDimensionsDialogOpen: (v: boolean) => void;
  setDragPreviewPos: (pos: [number, number] | null) => void;
  cancelWire: () => void;
  deselectComponent: () => void;

  // Board resize
  resizeBoard: (newRows: number, newCols: number, newWidthCm: number, newHeightCm: number) => void;

  // Persistence
  clearAll: () => void;
  loadState: (state: BoardState) => void;

  // Undo / redo
  pushUndo: () => void;
  undo: () => void;
  redo: () => void;
  _undoStack: Snapshot[];
  _redoStack: Snapshot[];
}

// Helper: extract serialisable board state from the store
function extractBoardState(s: PerfboardStore): BoardState {
  return {
    rows: s.rows,
    cols: s.cols,
    widthCm: s.widthCm,
    heightCm: s.heightCm,
    rotation: s.rotation,
    activeSide: s.activeSide,
    sides: s.sides,
    components: s.components,
  };
}

function clearComponentPins(sides: Record<SideName, BoardSide>, comp: Component) {
  for (const side of ["front", "back"] as SideName[]) {
    for (const [rr, rc] of comp.pins) {
      const ar = comp.row + rr;
      const ac = comp.col + rc;
      if (ar >= 0 && ar < sides[side].grid.length && ac >= 0 && ac < sides[side].grid[0].length) {
        sides[side].grid[ar][ac] = CellType.EMPTY;
        delete sides[side].labels[`${ar},${ac}`];
      }
    }
  }
}

function stampComponentPins(sides: Record<SideName, BoardSide>, comp: Component) {
  for (const side of ["front", "back"] as SideName[]) {
    for (const [rr, rc, label] of comp.pins) {
      const ar = comp.row + rr;
      const ac = comp.col + rc;
      if (ar >= 0 && ar < sides[side].grid.length && ac >= 0 && ac < sides[side].grid[0].length) {
        sides[side].grid[ar][ac] = CellType.COMPONENT;
        sides[side].labels[`${ar},${ac}`] = label;
      }
    }
  }
}

export const usePerfboardStore = create<PerfboardStore>((set, get) => ({
  // ── Initial board state ──────────────────────────────────────────────
  rows: DEFAULT_ROWS,
  cols: DEFAULT_COLS,
  widthCm: DEFAULT_WIDTH_CM,
  heightCm: DEFAULT_HEIGHT_CM,
  rotation: 0,
  activeSide: "front" as SideName,
  sides: {
    front: makeEmptySide(DEFAULT_ROWS, DEFAULT_COLS),
    back: makeEmptySide(DEFAULT_ROWS, DEFAULT_COLS),
  },
  components: [],

  // ── UI state ─────────────────────────────────────────────────────────
  currentTool: CellType.EMPTY,
  drawingMode: "wire" as DrawingMode,
  wireStart: null,
  isDrawingWire: false,
  pendingComponent: null,
  selectedComponent: null,
  showGridLines: true,
  showCoordinates: true,
  showOtherSide: false,
  statusMessage: "Ready. Left-click to place, Right-click to erase.",
  cursorPos: null,
  customDialogOpen: false,
  dimensionsDialogOpen: false,
  dragPreviewPos: null,

  // ── Undo / redo ──────────────────────────────────────────────────────
  _undoStack: [],
  _redoStack: [],

  // ── Derived helpers ──────────────────────────────────────────────────
  grid: () => get().sides[get().activeSide].grid,
  wires: () => get().sides[get().activeSide].wires,
  labels: () => get().sides[get().activeSide].labels,

  // ── Actions ──────────────────────────────────────────────────────────
  setCell: (row, col, cellType) => {
    const s = get();
    const grid = s.sides[s.activeSide].grid;
    if (row < 0 || row >= s.rows || col < 0 || col >= s.cols) return;
    if (s.isComponentCell(row, col)) return;
    if (grid[row][col] === cellType) return;
    const newGrid = grid.map((r) => [...r]);
    newGrid[row][col] = cellType;
    set({
      sides: {
        ...s.sides,
        [s.activeSide]: { ...s.sides[s.activeSide], grid: newGrid },
      },
    });
  },

  addWire: (wire) => {
    const s = get();
    const sideData = s.sides[s.activeSide];
    set({
      sides: {
        ...s.sides,
        [s.activeSide]: { ...sideData, wires: [...sideData.wires, wire] },
      },
    });
  },

  deleteWireAt: (row, col) => {
    const s = get();
    const wires = s.sides[s.activeSide].wires;
    if (wires.length === 0) return false;
    let bestIdx: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      const d1 = Math.abs(w.start_row - row) + Math.abs(w.start_col - col);
      const d2 = Math.abs(w.end_row - row) + Math.abs(w.end_col - col);
      const d = Math.min(d1, d2);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx !== null && bestDist <= 2) {
      const newWires = [...wires];
      newWires.splice(bestIdx, 1);
      set({
        sides: {
          ...s.sides,
          [s.activeSide]: { ...s.sides[s.activeSide], wires: newWires },
        },
        statusMessage: "Wire deleted.",
      });
      return true;
    }
    return false;
  },

  addComponent: (comp) => {
    const s = get();
    const newSides = deepCloneSides(s.sides);
    stampComponentPins(newSides, comp);
    set({
      components: [...s.components, comp],
      sides: newSides,
    });
  },

  removeComponent: (idx) => {
    const s = get();
    if (idx < 0 || idx >= s.components.length) return;
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const newComps = [...s.components];
    newComps.splice(idx, 1);
    set({
      components: newComps,
      sides: newSides,
      selectedComponent: null,
      statusMessage: `Removed ${comp.name}`,
    });
  },

  moveComponent: (idx, newRow, newCol) => {
    const s = get();
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const movedComp = { ...comp, row: newRow, col: newCol };
    stampComponentPins(newSides, movedComp);
    const newComps = [...s.components];
    newComps[idx] = movedComp;
    set({ components: newComps, sides: newSides });
  },

  rotateComponentCW: (idx) => {
    const s = get();
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const oldH = comp.height;
    const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [c, oldH - 1 - r, lbl]);
    let newW = comp.height, newH = comp.width;
    let newRow = comp.row, newCol = comp.col;
    if (newRow + newH > s.rows) newRow = s.rows - newH;
    if (newCol + newW > s.cols) newCol = s.cols - newW;
    const updated: Component = { ...comp, row: newRow, col: newCol, width: newW, height: newH, pins: newPins };
    stampComponentPins(newSides, updated);
    const newComps = [...s.components]; newComps[idx] = updated;
    set({ components: newComps, sides: newSides, statusMessage: `Rotated ${comp.name} 90° clockwise.` });
  },

  rotateComponentCCW: (idx) => {
    const s = get();
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const oldW = comp.width;
    const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [oldW - 1 - c, r, lbl]);
    let newW = comp.height, newH = comp.width;
    let newRow = comp.row, newCol = comp.col;
    if (newRow + newH > s.rows) newRow = s.rows - newH;
    if (newCol + newW > s.cols) newCol = s.cols - newW;
    const updated: Component = { ...comp, row: newRow, col: newCol, width: newW, height: newH, pins: newPins };
    stampComponentPins(newSides, updated);
    const newComps = [...s.components]; newComps[idx] = updated;
    set({ components: newComps, sides: newSides, statusMessage: `Rotated ${comp.name} 90° counter-clockwise.` });
  },

  flipComponentH: (idx) => {
    const s = get();
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [r, comp.width - 1 - c, lbl]);
    const updated = { ...comp, pins: newPins };
    stampComponentPins(newSides, updated);
    const newComps = [...s.components]; newComps[idx] = updated;
    set({ components: newComps, sides: newSides, statusMessage: `Flipped ${comp.name} horizontally.` });
  },

  flipComponentV: (idx) => {
    const s = get();
    const comp = s.components[idx];
    const newSides = deepCloneSides(s.sides);
    clearComponentPins(newSides, comp);
    const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [comp.height - 1 - r, c, lbl]);
    const updated = { ...comp, pins: newPins };
    stampComponentPins(newSides, updated);
    const newComps = [...s.components]; newComps[idx] = updated;
    set({ components: newComps, sides: newSides, statusMessage: `Flipped ${comp.name} vertically.` });
  },

  canPlaceComponentAt: (comp, newRow, newCol, selfIdx = null) => {
    const s = get();
    if (newRow < 0 || newCol < 0) return false;
    if (newRow + comp.height > s.rows || newCol + comp.width > s.cols) return false;
    for (let i = 0; i < s.components.length; i++) {
      if (i === selfIdx) continue;
      const other = s.components[i];
      if (
        newCol < other.col + other.width &&
        newCol + comp.width > other.col &&
        newRow < other.row + other.height &&
        newRow + comp.height > other.row
      ) return false;
    }
    return true;
  },

  isComponentCell: (row, col) => {
    const s = get();
    for (const comp of s.components) {
      for (const [rr, rc] of comp.pins) {
        if (comp.row + rr === row && comp.col + rc === col) return true;
      }
    }
    return false;
  },

  componentAt: (row, col) => {
    const s = get();
    for (let i = 0; i < s.components.length; i++) {
      const comp = s.components[i];
      if (row >= comp.row && row < comp.row + comp.height &&
          col >= comp.col && col < comp.col + comp.width) return i;
    }
    return null;
  },

  // ── Board transforms ────────────────────────────────────────────────
  rotateBoardCW: () => {
    const s = get();
    s.pushUndo();
    const oldRows = s.rows, oldCols = s.cols;
    const newRows = oldCols, newCols = oldRows;
    const newSides: Record<SideName, BoardSide> = { front: makeEmptySide(newRows, newCols), back: makeEmptySide(newRows, newCols) };
    for (const side of ["front", "back"] as SideName[]) {
      const old = s.sides[side];
      for (let r = 0; r < oldRows; r++)
        for (let c = 0; c < oldCols; c++)
          newSides[side].grid[c][oldRows - 1 - r] = old.grid[r][c];
      for (const [key, label] of Object.entries(old.labels)) {
        const [r, c] = key.split(",").map(Number);
        newSides[side].labels[`${c},${oldRows - 1 - r}`] = label;
      }
      newSides[side].wires = old.wires.map((w) => ({
        ...w,
        start_row: w.start_col, start_col: oldRows - 1 - w.start_row,
        end_row: w.end_col, end_col: oldRows - 1 - w.end_row,
      }));
    }
    const newComps = s.components.map((comp) => {
      const newRow = comp.col;
      const newCol = oldRows - 1 - comp.row - comp.height + 1;
      const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [c, comp.height - 1 - r, lbl]);
      return { ...comp, row: newRow, col: newCol, width: comp.height, height: comp.width, pins: newPins };
    });
    set({
      rows: newRows, cols: newCols,
      widthCm: s.heightCm, heightCm: s.widthCm,
      rotation: (s.rotation + 90) % 360,
      sides: newSides, components: newComps,
    });
  },

  rotateBoardCCW: () => {
    const s = get();
    s.pushUndo();
    const oldRows = s.rows, oldCols = s.cols;
    const newRows = oldCols, newCols = oldRows;
    const newSides: Record<SideName, BoardSide> = { front: makeEmptySide(newRows, newCols), back: makeEmptySide(newRows, newCols) };
    for (const side of ["front", "back"] as SideName[]) {
      const old = s.sides[side];
      for (let r = 0; r < oldRows; r++)
        for (let c = 0; c < oldCols; c++)
          newSides[side].grid[oldCols - 1 - c][r] = old.grid[r][c];
      for (const [key, label] of Object.entries(old.labels)) {
        const [r, c] = key.split(",").map(Number);
        newSides[side].labels[`${oldCols - 1 - c},${r}`] = label;
      }
      newSides[side].wires = old.wires.map((w) => ({
        ...w,
        start_row: oldCols - 1 - w.start_col, start_col: w.start_row,
        end_row: oldCols - 1 - w.end_col, end_col: w.end_row,
      }));
    }
    const newComps = s.components.map((comp) => {
      const newRow = oldCols - 1 - comp.col - comp.width + 1;
      const newCol = comp.row;
      const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [comp.width - 1 - c, r, lbl]);
      return { ...comp, row: newRow, col: newCol, width: comp.height, height: comp.width, pins: newPins };
    });
    set({
      rows: newRows, cols: newCols,
      widthCm: s.heightCm, heightCm: s.widthCm,
      rotation: (s.rotation + 270) % 360,
      sides: newSides, components: newComps,
    });
  },

  flipBoardH: () => {
    const s = get();
    s.pushUndo();
    const newSides = deepCloneSides(s.sides);
    for (const side of ["front", "back"] as SideName[]) {
      for (let r = 0; r < s.rows; r++) newSides[side].grid[r].reverse();
      const newLabels: Record<string, string> = {};
      for (const [key, label] of Object.entries(newSides[side].labels)) {
        const [r, c] = key.split(",").map(Number);
        newLabels[`${r},${s.cols - 1 - c}`] = label;
      }
      newSides[side].labels = newLabels;
      newSides[side].wires = newSides[side].wires.map((w) => ({
        ...w,
        start_col: s.cols - 1 - w.start_col,
        end_col: s.cols - 1 - w.end_col,
      }));
    }
    const newComps = s.components.map((comp) => {
      const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [r, comp.width - 1 - c, lbl]);
      return { ...comp, col: s.cols - comp.col - comp.width, pins: newPins };
    });
    set({ sides: newSides, components: newComps, statusMessage: "Board flipped horizontally" });
  },

  flipBoardV: () => {
    const s = get();
    s.pushUndo();
    const newSides = deepCloneSides(s.sides);
    for (const side of ["front", "back"] as SideName[]) {
      newSides[side].grid.reverse();
      const newLabels: Record<string, string> = {};
      for (const [key, label] of Object.entries(newSides[side].labels)) {
        const [r, c] = key.split(",").map(Number);
        newLabels[`${s.rows - 1 - r},${c}`] = label;
      }
      newSides[side].labels = newLabels;
      newSides[side].wires = newSides[side].wires.map((w) => ({
        ...w,
        start_row: s.rows - 1 - w.start_row,
        end_row: s.rows - 1 - w.end_row,
      }));
    }
    const newComps = s.components.map((comp) => {
      const newPins: Pin[] = comp.pins.map(([r, c, lbl]) => [comp.height - 1 - r, c, lbl]);
      return { ...comp, row: s.rows - comp.row - comp.height, pins: newPins };
    });
    set({ sides: newSides, components: newComps, statusMessage: "Board flipped vertically" });
  },

  // ── Side switching ──────────────────────────────────────────────────
  setSide: (side) => {
    if (side === get().activeSide) return;
    set({
      activeSide: side,
      wireStart: null,
      isDrawingWire: false,
      selectedComponent: null,
      pendingComponent: null,
      dragPreviewPos: null,
      statusMessage: `Switched to: ${side === "front" ? "Front (component side)" : "Back (solder side)"}`,
    });
  },

  toggleSide: () => {
    const s = get();
    s.setSide(s.activeSide === "front" ? "back" : "front");
  },

  // ── UI setters ──────────────────────────────────────────────────────
  setCurrentTool: (tool) => set({ currentTool: tool, statusMessage: `Selected: ${tool}. Left-click to place.` }),
  setDrawingMode: (mode) => {
    set({
      drawingMode: mode,
      wireStart: null,
      isDrawingWire: false,
      selectedComponent: null,
      pendingComponent: null,
      dragPreviewPos: null,
      statusMessage: mode === "wire"
        ? "Wire mode: click to set start point, click again to complete wire."
        : "Select mode: click a component to select, then drag to move it.",
    });
  },
  setWireStart: (pos) => set({ wireStart: pos }),
  setIsDrawingWire: (v) => set({ isDrawingWire: v }),
  setPendingComponent: (pc) => set({ pendingComponent: pc }),
  setSelectedComponent: (idx) => set({ selectedComponent: idx }),
  setShowGridLines: (v) => set({ showGridLines: v }),
  setShowCoordinates: (v) => set({ showCoordinates: v }),
  setShowOtherSide: (v) => set({ showOtherSide: v }),
  setStatus: (msg) => set({ statusMessage: msg }),
  setCursorPos: (pos) => set({ cursorPos: pos }),
  setCustomDialogOpen: (v) => set({ customDialogOpen: v }),
  setDimensionsDialogOpen: (v) => set({ dimensionsDialogOpen: v }),
  setDragPreviewPos: (pos) => set({ dragPreviewPos: pos }),

  resizeBoard: (newRows, newCols, newWidthCm, newHeightCm) => {
    const s = get();
    s.pushUndo();
    const newSides = {
      front: makeEmptySide(newRows, newCols),
      back: makeEmptySide(newRows, newCols),
    } as Record<SideName, BoardSide>;
    // Copy existing cells, labels, and wires that fit within new bounds
    for (const side of ["front", "back"] as SideName[]) {
      const oldGrid = s.sides[side].grid;
      const newGrid = newSides[side].grid;
      const copyRows = Math.min(s.rows, newRows);
      const copyCols = Math.min(s.cols, newCols);
      for (let r = 0; r < copyRows; r++) {
        for (let c = 0; c < copyCols; c++) {
          newGrid[r][c] = oldGrid[r][c];
        }
      }
      for (const [key, label] of Object.entries(s.sides[side].labels)) {
        const [rStr, cStr] = key.split(",");
        const r = Number(rStr), c = Number(cStr);
        if (r < newRows && c < newCols) {
          newSides[side].labels[key] = label;
        }
      }
      newSides[side].wires = s.sides[side].wires.filter(
        (w) => w.start_row < newRows && w.start_col < newCols && w.end_row < newRows && w.end_col < newCols
      );
    }
    // Keep components that fit entirely within new bounds
    const newComps = s.components.filter(
      (c) => c.row + c.height <= newRows && c.col + c.width <= newCols
    );
    set({
      rows: newRows,
      cols: newCols,
      widthCm: newWidthCm,
      heightCm: newHeightCm,
      sides: newSides,
      components: newComps,
      wireStart: null,
      isDrawingWire: false,
      pendingComponent: null,
      selectedComponent: null,
      dragPreviewPos: null,
      statusMessage: `Board resized to ${newCols}×${newRows} (${newWidthCm}cm × ${newHeightCm}cm)`,
    });
  },

  cancelWire: () => {
    const s = get();
    const updates: Partial<PerfboardStore> = {
      wireStart: null,
      isDrawingWire: false,
    };
    if (s.pendingComponent !== null) {
      updates.pendingComponent = null;
      updates.statusMessage = "Component placement cancelled.";
    }
    set(updates);
  },

  deselectComponent: () => set({
    selectedComponent: null,
    dragPreviewPos: null,
  }),

  // ── Persistence ─────────────────────────────────────────────────────
  clearAll: () => {
    const s = get();
    s.pushUndo();
    set({
      sides: {
        front: makeEmptySide(s.rows, s.cols),
        back: makeEmptySide(s.rows, s.cols),
      },
      components: [],
      wireStart: null,
      isDrawingWire: false,
      pendingComponent: null,
      selectedComponent: null,
      dragPreviewPos: null,
      statusMessage: "Board cleared (both sides)",
    });
  },

  loadState: (state) => {
    set({
      rows: state.rows,
      cols: state.cols,
      widthCm: state.widthCm,
      heightCm: state.heightCm,
      rotation: state.rotation,
      activeSide: state.activeSide,
      sides: state.sides,
      components: state.components,
      wireStart: null,
      isDrawingWire: false,
      pendingComponent: null,
      selectedComponent: null,
      dragPreviewPos: null,
      statusMessage: "Layout loaded.",
    });
  },

  // ── Undo / Redo ─────────────────────────────────────────────────────
  pushUndo: () => {
    const s = get();
    const snap = deepCloneBoardState(extractBoardState(s));
    const newStack = [...s._undoStack, snap];
    if (newStack.length > MAX_UNDO) newStack.shift();
    set({ _undoStack: newStack, _redoStack: [] });
  },

  undo: () => {
    const s = get();
    if (s._undoStack.length === 0) {
      set({ statusMessage: "Nothing to undo." });
      return;
    }
    const current = deepCloneBoardState(extractBoardState(s));
    const snap = s._undoStack[s._undoStack.length - 1];
    const newUndo = s._undoStack.slice(0, -1);
    set({
      ...snap,
      _undoStack: newUndo,
      _redoStack: [...s._redoStack, current],
      wireStart: null,
      isDrawingWire: false,
      pendingComponent: null,
      selectedComponent: null,
      dragPreviewPos: null,
      statusMessage: "Undo.",
    });
  },

  redo: () => {
    const s = get();
    if (s._redoStack.length === 0) {
      set({ statusMessage: "Nothing to redo." });
      return;
    }
    const current = deepCloneBoardState(extractBoardState(s));
    const snap = s._redoStack[s._redoStack.length - 1];
    const newRedo = s._redoStack.slice(0, -1);
    set({
      ...snap,
      _undoStack: [...s._undoStack, current],
      _redoStack: newRedo,
      wireStart: null,
      isDrawingWire: false,
      pendingComponent: null,
      selectedComponent: null,
      dragPreviewPos: null,
      statusMessage: "Redo.",
    });
  },
}));

/** Deep-clone the sides record (grids, wires, labels). */
function deepCloneSides(sides: Record<SideName, BoardSide>): Record<SideName, BoardSide> {
  const result = {} as Record<SideName, BoardSide>;
  for (const side of ["front", "back"] as SideName[]) {
    result[side] = {
      grid: sides[side].grid.map((r) => [...r]),
      wires: sides[side].wires.map((w) => ({ ...w })),
      labels: { ...sides[side].labels },
    };
  }
  return result;
}
