/**
 * BoardCanvas — the main interactive drawing surface.
 *
 * Renders the perfboard grid via HTML5 Canvas 2D and handles all mouse
 * interactions: cell painting, wire drawing, component placement, and
 * drag-and-drop.
 */
import { useCallback, useEffect, useRef } from "react";
import { usePerfboardStore } from "../store/boardStore";
import { CELL_SIZE, COLORS, MARGIN } from "../constants";
import { getCanvasSize, renderBoard, type RenderOptions } from "../utils/canvasRenderer";
import { getCellFromPos } from "../utils/helpers";
import type { Component, Wire } from "../types";
import { CellType } from "../types";

export default function BoardCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Pull state ────────────────────────────────────────────────────────
  const store = usePerfboardStore;
  const rows = store((s) => s.rows);
  const cols = store((s) => s.cols);
  const activeSide = store((s) => s.activeSide);
  const sides = store((s) => s.sides);
  const components = store((s) => s.components);
  const showGridLines = store((s) => s.showGridLines);
  const showCoordinates = store((s) => s.showCoordinates);
  const showOtherSide = store((s) => s.showOtherSide);
  const drawingMode = store((s) => s.drawingMode);
  const currentTool = store((s) => s.currentTool);
  const wireStart = store((s) => s.wireStart);
  const isDrawingWire = store((s) => s.isDrawingWire);
  const pendingComponent = store((s) => s.pendingComponent);
  const selectedComponent = store((s) => s.selectedComponent);
  const dragPreviewPos = store((s) => s.dragPreviewPos);

  // Refs for drag state (not reactive — just tracking during drag)
  const dragOffsetRef = useRef<[number, number] | null>(null);
  const dragActiveRef = useRef(false);
  const eraserDragRef = useRef(false);

  // Preview state stored in refs to avoid re-renders on every mouse-move
  const previewRef = useRef<{
    wirePreview: RenderOptions["wirePreview"];
    componentPreview: RenderOptions["componentPreview"];
    cursorCell: [number, number] | null;
  }>({ wirePreview: null, componentPreview: null, cursorCell: null });

  // ── Canvas sizing ────────────────────────────────────────────────────
  const { width: canvasW, height: canvasH } = getCanvasSize(rows, cols);

  // ── Draw ─────────────────────────────────────────────────────────────
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const state = usePerfboardStore.getState();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasW * dpr;
    canvas.height = canvasH * dpr;
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Compose drag preview if active
    let dragPreview: RenderOptions["dragPreview"] = null;
    if (dragPreviewPos && selectedComponent !== null) {
      const comp = state.components[selectedComponent];
      if (comp) {
        dragPreview = {
          comp,
          targetRow: dragPreviewPos[0],
          targetCol: dragPreviewPos[1],
          fits: state.canPlaceComponentAt(comp, dragPreviewPos[0], dragPreviewPos[1], selectedComponent),
        };
      }
    }

    const opts: RenderOptions = {
      showGridLines,
      showCoordinates,
      showOtherSide,
      wirePreview: previewRef.current.wirePreview,
      componentPreview: previewRef.current.componentPreview,
      dragPreview,
      selectedComponent,
      wireStartMarker: wireStart,
    };

    renderBoard(ctx, {
      rows: state.rows,
      cols: state.cols,
      widthCm: state.widthCm,
      heightCm: state.heightCm,
      rotation: state.rotation,
      activeSide: state.activeSide,
      sides: state.sides,
      components: state.components,
    }, opts);
  }, [canvasW, canvasH, rows, cols, activeSide, sides, components, showGridLines, showCoordinates, showOtherSide, wireStart, isDrawingWire, pendingComponent, selectedComponent, dragPreviewPos, currentTool, drawingMode]);

  // Redraw on state changes
  useEffect(() => {
    draw();
  }, [draw]);

  // ── Mouse helpers ────────────────────────────────────────────────────
  const getCell = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): [number, number] | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvasW / rect.width;
      const scaleY = canvasH / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      return getCellFromPos(x, y, rows, cols, MARGIN, CELL_SIZE, activeSide);
    },
    [rows, cols, activeSide, canvasW, canvasH],
  );

  // ── Click ────────────────────────────────────────────────────────────
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (e.button !== 0) return; // left click only
      const pos = getCell(e);
      if (!pos) return;
      const [row, col] = pos;
      const s = usePerfboardStore.getState();

      // Select mode
      if (s.drawingMode === "select") {
        const idx = s.componentAt(row, col);
        if (idx !== null) {
          const comp = s.components[idx];
          s.setSelectedComponent(idx);
          dragOffsetRef.current = [row - comp.row, col - comp.col];
          dragActiveRef.current = true;
          s.setStatus(`Selected ${comp.name}. Drag to move, H=flip horizontal, V=flip vertical.`);
        } else {
          s.deselectComponent();
          s.setStatus("Select mode: click a component to select, then drag to move it.");
        }
        return;
      }

      // Component placement
      if (s.pendingComponent) {
        const pc = s.pendingComponent;
        const placeCol = s.activeSide === "back" ? col - pc.width + 1 : col;
        if (row + pc.height > s.rows || placeCol < 0 || placeCol + pc.width > s.cols) {
          s.setStatus("Component doesn't fit at this position!");
          return;
        }
        s.pushUndo();
        const comp: Component = {
          name: pc.name,
          row,
          col: placeCol,
          width: pc.width,
          height: pc.height,
          pins: pc.pins,
        };
        s.addComponent(comp);
        s.setPendingComponent(null);
        previewRef.current.componentPreview = null;
        s.setStatus(`Placed ${pc.name} at row ${row + 1}, col ${placeCol + 1}`);
        return;
      }

      // Eraser tool: behave like right-click (delete wires / erase cells)
      if (s.currentTool === CellType.EMPTY) {
        s.cancelWire();
        previewRef.current.wirePreview = null;
        if (s.drawingMode === "wire") {
          s.pushUndo();
          s.deleteWireAt(row, col);
        } else {
          const compIdx = s.componentAt(row, col);
          if (compIdx !== null) {
            s.pushUndo();
            s.removeComponent(compIdx);
          } else {
            s.pushUndo();
            s.setCell(row, col, CellType.EMPTY);
          }
        }
        eraserDragRef.current = true;
        return;
      }

      // Wire mode
      if (s.drawingMode === "wire") {
        if (!s.wireStart) {
          s.setWireStart([row, col]);
          s.setIsDrawingWire(true);
          s.setStatus(`Wire start: (${row + 1}, ${col + 1}). Click another cell to complete.`);
        } else {
          s.pushUndo();
          const [sr, sc] = s.wireStart;
          const wire: Wire = {
            start_row: sr,
            start_col: sc,
            end_row: row,
            end_col: col,
            wire_type: s.currentTool,
          };
          s.addWire(wire);
          s.setWireStart(null);
          s.setIsDrawingWire(false);
          previewRef.current.wirePreview = null;
          s.setStatus(`Wire placed from (${sr + 1},${sc + 1}) to (${row + 1},${col + 1}).`);
        }
      }
    },
    [getCell],
  );

  // ── Drag ─────────────────────────────────────────────────────────────
  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const pos = getCell(e);
      const s = usePerfboardStore.getState();

      if (pos) {
        const [row, col] = pos;
        s.setCursorPos({ row, col });

        // Eraser drag: continuously erase under cursor
        if (eraserDragRef.current && s.currentTool === CellType.EMPTY) {
          if (s.drawingMode === "wire") {
            s.deleteWireAt(row, col);
          } else {
            s.setCell(row, col, CellType.EMPTY);
          }
          return;
        }

        // Drag-and-drop
        if (dragActiveRef.current && dragOffsetRef.current && s.selectedComponent !== null) {
          const [dr, dc] = dragOffsetRef.current;
          const targetRow = row - dr;
          const targetCol = col - dc;
          const prev = s.dragPreviewPos;
          if (!prev || prev[0] !== targetRow || prev[1] !== targetCol) {
            s.setDragPreviewPos([targetRow, targetCol]);
          }
          return;
        }

        // Component placement preview
        if (s.pendingComponent) {
          const pc = s.pendingComponent;
          const placeCol = s.activeSide === "back" ? col - pc.width + 1 : col;
          const fits =
            row + pc.height <= s.rows && placeCol >= 0 && placeCol + pc.width <= s.cols;
          previewRef.current.componentPreview = {
            name: pc.name,
            row,
            col: s.activeSide === "back" ? col : col,
            width: pc.width,
            height: pc.height,
            fits,
          };
          draw();
          return;
        }

        // Wire preview
        if (s.isDrawingWire && s.wireStart) {
          const color = COLORS[s.currentTool] ?? "#ffffff";
          previewRef.current.wirePreview = {
            startRow: s.wireStart[0],
            startCol: s.wireStart[1],
            endRow: row,
            endCol: col,
            color,
          };
          draw();
          return;
        }
      } else {
        s.setCursorPos(null);
      }
    },
    [getCell, draw],
  );

  // ── Release ──────────────────────────────────────────────────────────
  const handleMouseUp = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (e.button !== 0) return;
      eraserDragRef.current = false;
      const s = usePerfboardStore.getState();
      if (dragActiveRef.current && s.selectedComponent !== null && s.dragPreviewPos) {
        const [targetRow, targetCol] = s.dragPreviewPos;
        const comp = s.components[s.selectedComponent];
        if (
          (targetRow !== comp.row || targetCol !== comp.col) &&
          s.canPlaceComponentAt(comp, targetRow, targetCol, s.selectedComponent)
        ) {
          s.pushUndo();
          s.moveComponent(s.selectedComponent, targetRow, targetCol);
          s.setStatus(`Moved ${comp.name} to row ${targetRow + 1}, col ${targetCol + 1}`);
        }
        s.setDragPreviewPos(null);
      }
      dragActiveRef.current = false;
      dragOffsetRef.current = null;
    },
    [],
  );

  // ── Right-click ──────────────────────────────────────────────────────
  const handleContextMenu = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const pos = getCell(e);
      const s = usePerfboardStore.getState();

      if (s.drawingMode === "wire") {
        if (s.isDrawingWire) {
          s.cancelWire();
          previewRef.current.wirePreview = null;
          s.setStatus("Wire cancelled.");
        } else if (pos) {
          s.pushUndo();
          s.deleteWireAt(pos[0], pos[1]);
        }
      } else {
        if (pos) {
          s.pushUndo();
          s.setCell(pos[0], pos[1], CellType.EMPTY);
        }
      }
    },
    [getCell],
  );

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto bg-[#1e1e1e] rounded-lg border border-gray-700"
    >
      <canvas
        ref={canvasRef}
        style={{ width: canvasW, height: canvasH, cursor: "crosshair" }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onContextMenu={handleContextMenu}
      />
    </div>
  );
}
