/**
 * CustomComponentDialog — modal for defining a custom component.
 * Matches the Python _place_custom_component dialog.
 */
import { useRef, useState } from "react";
import { usePerfboardStore } from "../store/boardStore";
import { customPerimeterPins } from "../utils/components";

export default function CustomComponentDialog() {
  const open = usePerfboardStore((s) => s.customDialogOpen);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("Custom");
  const [width, setWidth] = useState(4);
  const [height, setHeight] = useState(4);

  // Sync dialog open/close with DOM
  if (open && dialogRef.current && !dialogRef.current.open) {
    dialogRef.current.showModal();
  }

  function close() {
    dialogRef.current?.close();
    usePerfboardStore.getState().setCustomDialogOpen(false);
  }

  function handlePlace() {
    const trimmed = name.trim();
    if (!trimmed) {
      alert("Name cannot be empty.");
      return;
    }
    if (width < 1 || height < 1) {
      alert("Size must be at least 1×1.");
      return;
    }
    const pins = customPerimeterPins(width, height);
    const st = usePerfboardStore.getState();
    st.cancelWire();
    st.setPendingComponent({ name: trimmed, width, height, pins });
    st.setStatus(`Click to place ${trimmed} (${width}x${height}). Press Escape to cancel.`);
    close();
  }

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      className="bg-gray-900 text-gray-200 rounded-lg p-6 border border-gray-600 shadow-xl backdrop:bg-black/50 min-w-[280px]"
      onCancel={close}
    >
      <h2 className="text-lg font-semibold mb-4">Custom Component</h2>

      <div className="space-y-3">
        <label className="block text-sm">
          <span className="text-gray-400">Name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded bg-gray-800 border border-gray-600 px-2 py-1 text-sm focus:outline-none focus:border-blue-500"
            autoFocus
          />
        </label>

        <label className="block text-sm">
          <span className="text-gray-400">Width (cols)</span>
          <input
            type="number"
            min={1}
            max={60}
            value={width}
            onChange={(e) => setWidth(Math.max(1, Number(e.target.value)))}
            className="mt-1 w-full rounded bg-gray-800 border border-gray-600 px-2 py-1 text-sm focus:outline-none focus:border-blue-500"
          />
        </label>

        <label className="block text-sm">
          <span className="text-gray-400">Height (rows)</span>
          <input
            type="number"
            min={1}
            max={36}
            value={height}
            onChange={(e) => setHeight(Math.max(1, Number(e.target.value)))}
            className="mt-1 w-full rounded bg-gray-800 border border-gray-600 px-2 py-1 text-sm focus:outline-none focus:border-blue-500"
          />
        </label>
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
          onClick={handlePlace}
        >
          Place
        </button>
      </div>
    </dialog>
  );
}
