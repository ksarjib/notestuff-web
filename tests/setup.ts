import "@testing-library/jest-dom/vitest";

// Konva needs a canvas element in jsdom
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = (() => null) as any;
}
