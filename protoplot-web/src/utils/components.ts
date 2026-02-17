/**
 * Component template definitions — direct port of the Python component factories.
 */
import type { Pin } from "../types";

export interface ComponentTemplate {
  name: string;
  width: number;
  height: number;
  pins: Pin[];
}

export function esp32Template(): ComponentTemplate {
  const width = 10;
  const height = 15;
  const pins: Pin[] = [];
  const leftLabels = ["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25", "D33", "D32", "D35", "D34", "VN", "VP", "EN"];
  const rightLabels = ["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5", "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"];

  for (let i = 0; i < leftLabels.length; i++) {
    pins.push([i, 0, leftLabels[i].substring(0, 3)]);
  }
  for (let i = 0; i < rightLabels.length; i++) {
    pins.push([i, width - 1, rightLabels[i].substring(0, 3)]);
  }
  return { name: "ESP32", width, height, pins };
}

export function servoHeaderTemplate(): ComponentTemplate {
  return {
    name: "Servo",
    width: 3,
    height: 1,
    pins: [
      [0, 0, "S"],
      [0, 1, "+"],
      [0, 2, "-"],
    ],
  };
}

export function screwTerminalTemplate(): ComponentTemplate {
  return {
    name: "Terminal",
    width: 2,
    height: 1,
    pins: [
      [0, 0, "+"],
      [0, 1, "-"],
    ],
  };
}

export function piHeaderTemplate(): ComponentTemplate {
  const width = 2;
  const height = 10;
  const pins: Pin[] = [];
  const leftLabels = ["3V3", "GP2", "GP3", "GP4", "GND", "GP17", "GP27", "GP22", "3V3", "GP10"];
  const rightLabels = ["5V", "5V", "GND", "GP14", "GP15", "GP18", "GND", "GP23", "GP24", "GND"];

  for (let i = 0; i < leftLabels.length; i++) {
    pins.push([i, 0, leftLabels[i].substring(0, 2)]);
  }
  for (let i = 0; i < rightLabels.length; i++) {
    pins.push([i, 1, rightLabels[i].substring(0, 2)]);
  }
  return { name: "Pi GPIO", width, height, pins };
}

/**
 * Generate perimeter pins for a custom component of given size.
 * Matches the Python _place_custom_component algorithm.
 */
export function customPerimeterPins(w: number, h: number): Pin[] {
  const pins: Pin[] = [];
  let num = 1;

  // Top edge (left to right)
  for (let c = 0; c < w; c++) {
    pins.push([0, c, String(num++)]);
  }
  // Right edge (top+1 to bottom)
  for (let r = 1; r < h; r++) {
    pins.push([r, w - 1, String(num++)]);
  }
  // Bottom edge (right-1 to left), only if height > 1
  if (h > 1) {
    for (let c = w - 2; c >= 0; c--) {
      pins.push([h - 1, c, String(num++)]);
    }
  }
  // Left edge (bottom-1 to top+1), only if width > 1
  if (w > 1) {
    for (let r = h - 2; r >= 1; r--) {
      pins.push([r, 0, String(num++)]);
    }
  }
  return pins;
}
