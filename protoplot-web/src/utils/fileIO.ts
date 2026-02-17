/**
 * File I/O utilities: save, load, and export ASCII.
 * Handles v1.0/v1.1 and v1.2 JSON formats.
 */
import type {
  BoardState,
  Component,
  SaveDataLegacy,
  SaveDataV12,
  SideName,
  Wire,
} from "../types";
import { CellType } from "../types";
import { makeEmptyGrid, makeEmptySide } from "./helpers";
import { CELL_LABELS } from "../constants";

function download(content: string, filename: string, mime = "application/json") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Serialise current state to v1.2 JSON and trigger download. */
export function saveLayout(state: BoardState, filename = "layout.json") {
  const data: SaveDataV12 = {
    version: "1.2",
    board: {
      rows: state.rows,
      cols: state.cols,
      width_cm: state.widthCm,
      height_cm: state.heightCm,
    },
    components: state.components,
    front: {
      grid: state.sides.front.grid.map((row) => row.map((c) => c as string)),
      wires: state.sides.front.wires,
      labels: { ...state.sides.front.labels },
    },
    back: {
      grid: state.sides.back.grid.map((row) => row.map((c) => c as string)),
      wires: state.sides.back.wires,
      labels: { ...state.sides.back.labels },
    },
  };
  download(JSON.stringify(data, null, 2), filename);
}

/** Parse a loaded JSON file and return a BoardState.  Handles v1.0/v1.1 and v1.2. */
export function parseLayout(json: string): BoardState {
  const data = JSON.parse(json) as SaveDataV12 | SaveDataLegacy;
  const version = (data as { version?: string }).version ?? "1.0";

  const boardInfo = (data as SaveDataV12).board ?? {
    rows: 36,
    cols: 60,
    width_cm: 15,
    height_cm: 9,
  };
  const rows = boardInfo.rows;
  const cols = boardInfo.cols;

  const state: BoardState = {
    rows,
    cols,
    widthCm: boardInfo.width_cm,
    heightCm: boardInfo.height_cm,
    rotation: 0,
    activeSide: "front",
    sides: {
      front: makeEmptySide(rows, cols),
      back: makeEmptySide(rows, cols),
    },
    components: ((data as SaveDataV12).components ?? []).map((c: Component) => ({
      ...c,
      pins: c.pins.map((p) => [...p] as [number, number, string]),
    })),
  };

  if (version >= "1.2") {
    const d12 = data as SaveDataV12;
    for (const side of ["front", "back"] as SideName[]) {
      const sideData = d12[side];
      const grid = makeEmptyGrid(rows, cols);
      for (let r = 0; r < Math.min(sideData.grid.length, rows); r++) {
        for (let c = 0; c < Math.min(sideData.grid[r].length, cols); c++) {
          grid[r][c] = sideData.grid[r][c] as CellType;
        }
      }
      state.sides[side].grid = grid;
      state.sides[side].wires = (sideData.wires ?? []).map((w: Wire) => ({ ...w }));
      state.sides[side].labels = { ...(sideData.labels ?? {}) };
    }
  } else {
    // Legacy v1.0/v1.1
    const legacy = data as SaveDataLegacy;
    const grid = makeEmptyGrid(rows, cols);
    for (let r = 0; r < Math.min(legacy.grid.length, rows); r++) {
      for (let c = 0; c < Math.min(legacy.grid[r].length, cols); c++) {
        grid[r][c] = legacy.grid[r][c] as CellType;
      }
    }
    state.sides.front.grid = grid;
    state.sides.front.wires = (legacy.wires ?? []).map((w: Wire) => ({ ...w }));
    state.sides.front.labels = { ...(legacy.labels ?? {}) };
  }

  return state;
}

/** Prompt user to pick a JSON file, parse it, and return the BoardState. */
export function loadLayoutFromFile(): Promise<BoardState | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) { resolve(null); return; }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve(parseLayout(reader.result as string));
        } catch (e) {
          alert(`Failed to load: ${e}`);
          resolve(null);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}

/** Export the board as ASCII art and download as .txt. */
export function exportAscii(state: BoardState, filename = "layout.txt") {
  const lines: string[] = [];
  lines.push(`# Perfboard Layout (${state.widthCm}cm x ${state.heightCm}cm)`);
  lines.push(`# Grid: ${state.cols} columns x ${state.rows} rows`);
  lines.push("");
  lines.push("Legend: + = Power, - = Ground, S = Signal, T = TX, R = RX, C = Component, . = Empty");
  lines.push("");

  for (const sideName of ["front", "back"] as SideName[]) {
    const side = state.sides[sideName];
    const title = sideName === "front" ? "FRONT (component side)" : "BACK (solder side)";
    lines.push(`## ${title}`);
    lines.push("");

    let colHeader = "    ";
    for (let i = 0; i < state.cols; i++) {
      colHeader += (i + 1) % 5 === 0 ? String((i + 1) % 10) : " ";
    }
    lines.push(colHeader);
    lines.push("    " + "-".repeat(state.cols));

    for (let row = 0; row < state.rows; row++) {
      let rowStr = `${String(row + 1).padStart(3)}|`;
      for (let col = 0; col < state.cols; col++) {
        const displayCol = sideName === "back" ? state.cols - 1 - col : col;
        const key = `${row},${displayCol}`;
        if (side.labels[key]) {
          rowStr += side.labels[key][0];
        } else if (side.grid[row][displayCol] === CellType.EMPTY) {
          rowStr += ".";
        } else {
          rowStr += CELL_LABELS[side.grid[row][displayCol]] || ".";
        }
      }
      rowStr += `|${row + 1}`;
      lines.push(rowStr);
    }
    lines.push("    " + "-".repeat(state.cols));
    lines.push("");
  }

  if (state.components.length > 0) {
    lines.push("## Components:");
    for (const comp of state.components) {
      lines.push(`  - ${comp.name} at row ${comp.row + 1}, col ${comp.col + 1} (${comp.width}x${comp.height})`);
    }
  }

  for (const sideName of ["front", "back"] as SideName[]) {
    const wires = state.sides[sideName].wires;
    if (wires.length > 0) {
      const sideTitle = sideName === "front" ? "FRONT" : "BACK";
      lines.push("");
      lines.push(`## Wires (${sideTitle}):`);
      for (const w of wires) {
        lines.push(`  - ${w.wire_type}: (${w.start_row + 1},${w.start_col + 1}) -> (${w.end_row + 1},${w.end_col + 1})`);
      }
    }
  }

  download(lines.join("\n"), filename, "text/plain");
}
