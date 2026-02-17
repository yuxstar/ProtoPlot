/**
 * Canvas rendering functions — direct port of _draw_board, _draw_wires, etc.
 * All drawing is done via the HTML5 Canvas 2D API.
 */
import type { BoardState, Component, Wire } from "../types";
import { CellType, type SideName } from "../types";
import { BACK_EMPTY_COLOR, CELL_SIZE, COLORS, MARGIN } from "../constants";
import { cellCenter, displayCol } from "./helpers";

export interface RenderOptions {
  showGridLines: boolean;
  showCoordinates: boolean;
  showOtherSide: boolean;
  /** Preview state for wire-in-progress */
  wirePreview?: {
    startRow: number;
    startCol: number;
    endRow: number;
    endCol: number;
    color: string;
  } | null;
  /** Preview state for component placement */
  componentPreview?: {
    name: string;
    row: number;
    col: number;
    width: number;
    height: number;
    fits: boolean;
  } | null;
  /** Drag preview for component move */
  dragPreview?: {
    comp: Component;
    targetRow: number;
    targetCol: number;
    fits: boolean;
  } | null;
  /** Index of the selected component to highlight */
  selectedComponent?: number | null;
  /** Wire start marker position */
  wireStartMarker?: [number, number] | null;
}

export function getCanvasSize(rows: number, cols: number) {
  return {
    width: cols * CELL_SIZE + MARGIN * 2,
    height: rows * CELL_SIZE + MARGIN * 2,
  };
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  state: BoardState,
  opts: RenderOptions,
) {
  const { rows, cols, activeSide, sides, components } = state;
  const isBack = activeSide === "back";
  const emptyColor = isBack ? BACK_EMPTY_COLOR : COLORS[CellType.EMPTY];
  const grid = sides[activeSide].grid;
  const labels = sides[activeSide].labels;
  const canvasW = cols * CELL_SIZE + MARGIN * 2;
  const canvasH = rows * CELL_SIZE + MARGIN * 2;

  // Clear
  ctx.clearRect(0, 0, canvasW, canvasH);

  // Background
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, 0, canvasW, canvasH);

  // ── Side banner ──────────────────────────────────────────────────────
  const bannerColor = isBack ? "#2d5a4d" : "#1a1a2e";
  ctx.fillStyle = bannerColor;
  ctx.fillRect(0, 0, canvasW, MARGIN - 2);
  ctx.fillStyle = isBack ? "#88ddaa" : "#8888aa";
  ctx.font = "bold 9px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    isBack ? "BACK (solder side)" : "FRONT (component side)",
    MARGIN + (cols * CELL_SIZE) / 2,
    MARGIN / 2 - 2,
  );

  // ── Coordinate labels ────────────────────────────────────────────────
  if (opts.showCoordinates) {
    ctx.fillStyle = "#888";
    ctx.font = "7px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let col = 0; col < cols; col++) {
      if ((col + 1) % 5 === 0) {
        const vcol = displayCol(col, cols, activeSide);
        const x = MARGIN + vcol * CELL_SIZE + CELL_SIZE / 2;
        ctx.fillText(String(col + 1), x, 10);
      }
    }
    ctx.textAlign = "right";
    for (let row = 0; row < rows; row++) {
      if ((row + 1) % 5 === 0) {
        const y = MARGIN + row * CELL_SIZE + CELL_SIZE / 2;
        ctx.fillText(String(row + 1), MARGIN - 4, y);
      }
    }
  }

  // ── Cells ────────────────────────────────────────────────────────────
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const vcol = displayCol(col, cols, activeSide);
      const x1 = MARGIN + vcol * CELL_SIZE;
      const y1 = MARGIN + row * CELL_SIZE;

      const cellType = grid[row][col];
      const color = cellType === CellType.EMPTY ? emptyColor : COLORS[cellType];

      ctx.fillStyle = color;
      ctx.fillRect(x1, y1, CELL_SIZE, CELL_SIZE);

      if (opts.showGridLines) {
        ctx.strokeStyle = "#444";
        ctx.lineWidth = 1;
        ctx.strokeRect(x1 + 0.5, y1 + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
      }

      // Hole for empty cells
      if (cellType === CellType.EMPTY) {
        const cx = x1 + CELL_SIZE / 2;
        const cy = y1 + CELL_SIZE / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#999";
        ctx.fill();
        ctx.strokeStyle = "#666";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }

      // Label
      const key = `${row},${col}`;
      if (labels[key]) {
        const cx = x1 + CELL_SIZE / 2;
        const cy = y1 + CELL_SIZE / 2;
        ctx.fillStyle = "#000";
        ctx.font = "bold 6px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(labels[key], cx, cy);
      }
    }
  }

  // ── Components ───────────────────────────────────────────────────────
  for (let ci = 0; ci < components.length; ci++) {
    drawComponent(ctx, components[ci], cols, activeSide, opts.showGridLines);
    // Selection highlight
    if (opts.selectedComponent === ci) {
      drawComponentHighlight(ctx, components[ci], cols, activeSide);
    }
  }

  // ── Wires ────────────────────────────────────────────────────────────
  const wires = sides[activeSide].wires;
  for (const wire of wires) {
    drawWire(ctx, wire, cols, activeSide);
  }

  // ── Ghost wires (other side) ─────────────────────────────────────────
  if (opts.showOtherSide) {
    const other: SideName = activeSide === "front" ? "back" : "front";
    const otherWires = sides[other].wires;
    for (const wire of otherWires) {
      const [sx, sy] = cellCenter(wire.start_row, wire.start_col, cols, activeSide, MARGIN, CELL_SIZE);
      const [ex, ey] = cellCenter(wire.end_row, wire.end_col, cols, activeSide, MARGIN, CELL_SIZE);
      ctx.strokeStyle = "#555555";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // ── Wire start marker ───────────────────────────────────────────────
  if (opts.wireStartMarker) {
    const [sr, sc] = opts.wireStartMarker;
    const [cx, cy] = cellCenter(sr, sc, cols, activeSide, MARGIN, CELL_SIZE);
    const r = CELL_SIZE / 2 - 1;
    ctx.strokeStyle = "#00ffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ── Wire preview ─────────────────────────────────────────────────────
  if (opts.wirePreview) {
    const wp = opts.wirePreview;
    const [sx, sy] = cellCenter(wp.startRow, wp.startCol, cols, activeSide, MARGIN, CELL_SIZE);
    const [ex, ey] = cellCenter(wp.endRow, wp.endCol, cols, activeSide, MARGIN, CELL_SIZE);
    ctx.strokeStyle = wp.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ── Component placement preview ──────────────────────────────────────
  if (opts.componentPreview) {
    const cp = opts.componentPreview;
    const vcol = displayCol(cp.col, cols, activeSide);
    const x1 = MARGIN + vcol * CELL_SIZE;
    const y1 = MARGIN + cp.row * CELL_SIZE;
    const x2 = x1 + cp.width * CELL_SIZE;
    const y2 = y1 + cp.height * CELL_SIZE;
    const outlineColor = cp.fits ? "#00ff00" : "#ff0000";
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    ctx.setLineDash([]);
    ctx.fillStyle = outlineColor;
    ctx.font = "bold 8px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(cp.name, (x1 + x2) / 2, y1 - 2);
  }

  // ── Drag preview ─────────────────────────────────────────────────────
  if (opts.dragPreview) {
    const dp = opts.dragPreview;
    const outlineColor = dp.fits ? "#00ffff" : "#ff4444";
    const vl = isBack
      ? cols - dp.targetCol - dp.comp.width
      : dp.targetCol;
    const x1 = MARGIN + vl * CELL_SIZE;
    const y1 = MARGIN + dp.targetRow * CELL_SIZE;
    const x2 = x1 + dp.comp.width * CELL_SIZE;
    const y2 = y1 + dp.comp.height * CELL_SIZE;
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    ctx.setLineDash([]);
    ctx.fillStyle = outlineColor;
    ctx.font = "bold 8px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(dp.comp.name, (x1 + x2) / 2, y1 - 2);
    // Pin outlines
    for (const [rr, rc] of dp.comp.pins) {
      const pvcol = displayCol(dp.targetCol + rc, cols, activeSide);
      const px = MARGIN + pvcol * CELL_SIZE;
      const py = MARGIN + (dp.targetRow + rr) * CELL_SIZE;
      ctx.strokeStyle = outlineColor;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(px, py, CELL_SIZE, CELL_SIZE);
      ctx.setLineDash([]);
    }
  }
}

// ── Sub-draw functions ─────────────────────────────────────────────────

function drawComponent(
  ctx: CanvasRenderingContext2D,
  comp: Component,
  cols: number,
  activeSide: SideName,
  showGridLines: boolean,
) {
  const vl = activeSide === "back"
    ? cols - comp.col - comp.width
    : comp.col;
  const x1 = MARGIN + vl * CELL_SIZE;
  const y1 = MARGIN + comp.row * CELL_SIZE;
  const x2 = x1 + comp.width * CELL_SIZE;
  const y2 = y1 + comp.height * CELL_SIZE;

  // Body
  ctx.fillStyle = "#2d5a2d";
  ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
  ctx.strokeStyle = "#00ff00";
  ctx.lineWidth = 2;
  ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

  // Pins
  for (const [rr, rc, label] of comp.pins) {
    const absRow = comp.row + rr;
    const absCol = comp.col + rc;
    const vcol = displayCol(absCol, cols, activeSide);
    const px1 = MARGIN + vcol * CELL_SIZE;
    const py1 = MARGIN + absRow * CELL_SIZE;
    ctx.fillStyle = COLORS[CellType.COMPONENT];
    ctx.fillRect(px1, py1, CELL_SIZE, CELL_SIZE);
    if (showGridLines) {
      ctx.strokeStyle = "#444";
      ctx.lineWidth = 1;
      ctx.strokeRect(px1 + 0.5, py1 + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);
    }
    ctx.fillStyle = "#b0d4ff";
    ctx.font = "bold 6px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px1 + CELL_SIZE / 2, py1 + CELL_SIZE / 2);
  }

  // Name label
  const nameX = (x1 + x2) / 2;
  const nameY = y1 - 8;
  ctx.font = "bold 9px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const nameMetrics = ctx.measureText(comp.name);
  const pad = 2;
  const nbg_x = nameX - nameMetrics.width / 2 - pad;
  const nbg_y = nameY - 6 - pad;
  const nbg_w = nameMetrics.width + pad * 2;
  const nbg_h = 12 + pad * 2;
  ctx.fillStyle = "#1a1a2e";
  ctx.fillRect(nbg_x, nbg_y, nbg_w, nbg_h);
  ctx.strokeStyle = "#66b3ff";
  ctx.lineWidth = 1;
  ctx.strokeRect(nbg_x, nbg_y, nbg_w, nbg_h);
  ctx.fillStyle = "#66b3ff";
  ctx.fillText(comp.name, nameX, nameY);
}

function drawComponentHighlight(
  ctx: CanvasRenderingContext2D,
  comp: Component,
  cols: number,
  activeSide: SideName,
) {
  const vl = activeSide === "back"
    ? cols - comp.col - comp.width
    : comp.col;
  const x1 = MARGIN + vl * CELL_SIZE - 2;
  const y1 = MARGIN + comp.row * CELL_SIZE - 2;
  const w = comp.width * CELL_SIZE + 4;
  const h = comp.height * CELL_SIZE + 4;
  ctx.strokeStyle = "#00ffff";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 3]);
  ctx.strokeRect(x1, y1, w, h);
  ctx.setLineDash([]);
}

function drawWire(
  ctx: CanvasRenderingContext2D,
  wire: Wire,
  cols: number,
  activeSide: SideName,
) {
  const [sx, sy] = cellCenter(wire.start_row, wire.start_col, cols, activeSide, MARGIN, CELL_SIZE);
  const [ex, ey] = cellCenter(wire.end_row, wire.end_col, cols, activeSide, MARGIN, CELL_SIZE);

  let color: string;
  try {
    color = COLORS[wire.wire_type as CellType] ?? "#ffffff";
  } catch {
    color = "#ffffff";
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  // Endpoints
  const r = 3;
  for (const [px, py] of [[sx, sy], [ex, ey]]) {
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}
