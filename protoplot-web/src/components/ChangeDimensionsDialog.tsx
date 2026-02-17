/**
 * ChangeDimensionsDialog — modal for changing board dimensions.
 * Preserves existing content that fits within the new dimensions.
 */
import { useRef, useState } from "react";
import { usePerfboardStore } from "../store/boardStore";

export default function ChangeDimensionsDialog() {
  const open = usePerfboardStore((s) => s.dimensionsDialogOpen);
  const currentRows = usePerfboardStore((s) => s.rows);
  const currentCols = usePerfboardStore((s) => s.cols);
  const currentWidthCm = usePerfboardStore((s) => s.widthCm);
  const currentHeightCm = usePerfboardStore((s) => s.heightCm);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [rows, setRows] = useState(currentRows);
  const [cols, setCols] = useState(currentCols);
  const [widthCm, setWidthCm] = useState(currentWidthCm);
  const [heightCm, setHeightCm] = useState(currentHeightCm);
  const [autoCalcSize, setAutoCalcSize] = useState(true);

  // Sync dialog open/close with DOM & reset fields to current values
  if (open && dialogRef.current && !dialogRef.current.open) {
    setTimeout(() => {
      setRows(currentRows);
      setCols(currentCols);
      setWidthCm(currentWidthCm);
      setHeightCm(currentHeightCm);
    }, 0);
    dialogRef.current.showModal();
  }

  function close() {
    dialogRef.current?.close();
    usePerfboardStore.getState().setDimensionsDialogOpen(false);
  }

  function handleApply() {
    if (rows < 1 || cols < 1) {
      alert("Board must be at least 1×1.");
      return;
    }
    if (rows > 200 || cols > 200) {
      alert("Maximum 200 rows/cols.");
      return;
    }
    const finalWidthCm = autoCalcSize ? +(cols * 0.254).toFixed(2) : widthCm;
    const finalHeightCm = autoCalcSize ? +(rows * 0.254).toFixed(2) : heightCm;
    usePerfboardStore.getState().resizeBoard(rows, cols, finalWidthCm, finalHeightCm);
    close();
  }

  function handleRowsChange(v: number) {
    const clamped = Math.max(1, Math.min(200, v));
    setRows(clamped);
    if (autoCalcSize) setHeightCm(+(clamped * 0.254).toFixed(2));
  }

  function handleColsChange(v: number) {
    const clamped = Math.max(1, Math.min(200, v));
    setCols(clamped);
    if (autoCalcSize) setWidthCm(+(clamped * 0.254).toFixed(2));
  }

  if (!open) return null;

  const inputClasses =
    "mt-1 w-full rounded bg-gray-800 border border-gray-600 px-2 py-1 text-sm focus:outline-none focus:border-blue-500";

  return (
    <dialog
      ref={dialogRef}
      className="bg-gray-900 text-gray-200 rounded-lg p-6 border border-gray-600 shadow-xl backdrop:bg-black/50 min-w-[320px]"
      onCancel={close}
    >
      <h2 className="text-lg font-semibold mb-4">Board Dimensions</h2>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="text-gray-400">Columns</span>
            <input
              type="number"
              min={1}
              max={200}
              value={cols}
              onChange={(e) => handleColsChange(Number(e.target.value))}
              className={inputClasses}
              autoFocus
            />
          </label>
          <label className="block text-sm">
            <span className="text-gray-400">Rows</span>
            <input
              type="number"
              min={1}
              max={200}
              value={rows}
              onChange={(e) => handleRowsChange(Number(e.target.value))}
              className={inputClasses}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm py-0.5 cursor-pointer">
          <input
            type="checkbox"
            checked={autoCalcSize}
            onChange={(e) => setAutoCalcSize(e.target.checked)}
            className="accent-blue-500"
          />
          Auto-calculate physical size (2.54mm pitch)
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            <span className="text-gray-400">Width (cm)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={widthCm}
              disabled={autoCalcSize}
              onChange={(e) => setWidthCm(Math.max(0.1, Number(e.target.value)))}
              className={`${inputClasses} ${autoCalcSize ? "opacity-50" : ""}`}
            />
          </label>
          <label className="block text-sm">
            <span className="text-gray-400">Height (cm)</span>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={heightCm}
              disabled={autoCalcSize}
              onChange={(e) => setHeightCm(Math.max(0.1, Number(e.target.value)))}
              className={`${inputClasses} ${autoCalcSize ? "opacity-50" : ""}`}
            />
          </label>
        </div>

        <div className="text-xs text-gray-500 mt-1">
          Current: {currentCols}×{currentRows} ({currentWidthCm}cm × {currentHeightCm}cm)
          {(rows !== currentRows || cols !== currentCols) && (
            <span className="text-yellow-400 ml-1">
              → {cols}×{rows}
              {rows < currentRows || cols < currentCols
                ? " (content outside new bounds will be removed)"
                : ""}
            </span>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-5">
        <button
          className="px-4 py-1.5 text-sm rounded bg-gray-700 hover:bg-gray-600 transition-colors cursor-pointer"
          onClick={close}
        >
          Cancel
        </button>
        <button
          className="px-4 py-1.5 text-sm rounded bg-blue-700 hover:bg-blue-600 transition-colors cursor-pointer"
          onClick={handleApply}
        >
          Apply
        </button>
      </div>
    </dialog>
  );
}
