/**
 * Core data types for the Perfboard Wiring Planner.
 * Direct TypeScript port of the Python dataclasses and enums.
 */

export const CellType = {
  EMPTY: "empty",
  POWER: "power",       // +5-6V (Red)
  GROUND: "ground",     // GND (Black)
  SIGNAL: "signal",     // Generic signal (Yellow)
  TX: "tx",             // UART TX (Green)
  RX: "rx",             // UART RX (White)
  COMPONENT: "component", // Component pin (Blue)
} as const;

export type CellType = (typeof CellType)[keyof typeof CellType];

/** A pin definition: [relativeRow, relativeCol, label] */
export type Pin = [number, number, string];

export interface Component {
  name: string;
  row: number;
  col: number;
  width: number;
  height: number;
  pins: Pin[];
}

export interface Wire {
  start_row: number;
  start_col: number;
  end_row: number;
  end_col: number;
  wire_type: string; // CellType value
}

export interface BoardSide {
  grid: CellType[][];
  wires: Wire[];
  labels: Record<string, string>; // "row,col" -> label
}

export type SideName = "front" | "back";
export type DrawingMode = "wire" | "select";

export interface BoardState {
  rows: number;
  cols: number;
  widthCm: number;
  heightCm: number;
  rotation: number;
  activeSide: SideName;
  sides: Record<SideName, BoardSide>;
  components: Component[];
}

/** Serialised JSON format (v1.2) */
export interface SaveDataV12 {
  version: string;
  board: {
    rows: number;
    cols: number;
    width_cm: number;
    height_cm: number;
  };
  components: Component[];
  front: {
    grid: string[][];
    wires: Wire[];
    labels: Record<string, string>;
  };
  back: {
    grid: string[][];
    wires: Wire[];
    labels: Record<string, string>;
  };
}

/** Legacy JSON format (v1.0/v1.1) */
export interface SaveDataLegacy {
  version?: string;
  board?: {
    rows: number;
    cols: number;
    width_cm: number;
    height_cm: number;
  };
  grid: string[][];
  components: Component[];
  labels: Record<string, string>;
  wires: Wire[];
}
