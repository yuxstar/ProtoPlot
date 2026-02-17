/**
 * StatusBar — bottom bar showing contextual messages.
 */
import { usePerfboardStore } from "../store/boardStore";

export default function StatusBar() {
  const message = usePerfboardStore((s) => s.statusMessage);

  return (
    <footer className="h-7 bg-gray-900 border-t border-gray-700 flex items-center px-3 text-xs text-gray-400 select-none shrink-0">
      {message}
    </footer>
  );
}
