/**
 * Shared helper functions.
 */
import type { BoardSide, BoardState, SideName } from "../types";
import { CellType } from "../types";

export function makeEmptyGrid(rows: number, cols: number): CellType[][] {
  return Array.from({ length: rows }, () => Array(cols).fill(CellType.EMPTY));
}

export function makeEmptySide(rows: number, cols: number): BoardSide {
  return {
    grid: makeEmptyGrid(rows, cols),
    wires: [],
    labels: {},
  };
}

export function deepCloneBoardState(state: BoardState): BoardState {
  return {
    rows: state.rows,
    cols: state.cols,
    widthCm: state.widthCm,
    heightCm: state.heightCm,
    rotation: state.rotation,
    activeSide: state.activeSide,
    sides: {
      front: {
        grid: state.sides.front.grid.map((r) => [...r]),
        wires: state.sides.front.wires.map((w) => ({ ...w })),
        labels: { ...state.sides.front.labels },
      },
      back: {
        grid: state.sides.back.grid.map((r) => [...r]),
        wires: state.sides.back.wires.map((w) => ({ ...w })),
        labels: { ...state.sides.back.labels },
      },
    },
    components: state.components.map((c) => ({
      ...c,
      pins: c.pins.map((p) => [...p] as [number, number, string]),
    })),
  };
}

/** Map visual column → data column (mirrored when viewing back side). */
export function displayCol(col: number, cols: number, activeSide: SideName): number {
  if (activeSide === "back") return cols - 1 - col;
  return col;
}

/** Cell center in pixel coordinates. */
export function cellCenter(
  row: number, col: number,
  cols: number, activeSide: SideName,
  margin: number, cellSize: number,
): [number, number] {
  const vcol = displayCol(col, cols, activeSide);
  return [
    margin + vcol * cellSize + cellSize / 2,
    margin + row * cellSize + cellSize / 2,
  ];
}

/** Convert pixel coordinates to grid cell [row, col] (data coordinates). */
export function getCellFromPos(
  x: number, y: number,
  rows: number, cols: number,
  margin: number, cellSize: number,
  activeSide: SideName,
): [number, number] | null {
  const visualCol = Math.floor((x - margin) / cellSize);
  const row = Math.floor((y - margin) / cellSize);
  if (row >= 0 && row < rows && visualCol >= 0 && visualCol < cols) {
    const col = displayCol(visualCol, cols, activeSide);
    return [row, col];
  }
  return null;
}
