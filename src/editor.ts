// Position editor: fixes by hand what the network misread.
//
// - Click a palette piece (or the eraser), then click squares: places (or erases) that piece.
// - Drag a piece from the palette to a square, or a board piece to another square.
// - Drag a piece off the board, or right-click it, to remove it.

import { pieceSrc } from "./board";
import type { Square } from "./fen";

/** Tool picked in the palette: a piece ("K", "p"...), the eraser or none. */
export type Tool = string | "eraser" | null;

/** What the editor needs from the rest of the screen. */
export interface EditorHost {
  /** Sets the content of a square (index 0..63, a8→h1). */
  setSquare(index: number, piece: Square): void;
  /** Reads the content of a square. */
  getSquare(index: number): Square;
  /** Called when the tool changes (to redraw the palette). */
  toolChanged(tool: Tool): void;
}

/** Distance (px) the pointer must travel for a click to become a drag. */
const DRAG_THRESHOLD = 4;

export class PositionEditor {
  tool: Tool = null;
  /** Only touches the board while edit mode (pencil) is on. */
  enabled = false;
  private drag: {
    piece: string;
    from: number | null; // source square (null = came from the palette)
    startX: number;
    startY: number;
    ghost: HTMLImageElement | null;
  } | null = null;

  constructor(
    private host: EditorHost,
    board: HTMLElement,
    palettes: HTMLElement[],
  ) {
    board.addEventListener("pointerdown", (e) => this.onBoardDown(e));
    board.addEventListener("contextmenu", (e) => this.onRightClick(e));
    palettes.forEach((p) => p.addEventListener("pointerdown", (e) => this.onPaletteDown(e)));
    window.addEventListener("pointermove", (e) => this.onMove(e));
    window.addEventListener("pointerup", (e) => this.onUp(e));
    window.addEventListener("keydown", (e) => e.key === "Escape" && this.setTool(null));
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.tool = null;
    this.drag = null;
    this.host.toolChanged(null);
  }

  setTool(tool: Tool): void {
    this.tool = this.tool === tool ? null : tool;
    this.host.toolChanged(this.tool);
  }

  // ---------- Palette ----------

  private onPaletteDown(e: PointerEvent): void {
    const item = (e.target as HTMLElement).closest<HTMLElement>("[data-tool]");
    if (!this.enabled || !item || e.button !== 0) return;
    e.preventDefault();
    const tool = item.dataset.tool!;
    if (tool === "eraser") {
      this.setTool("eraser");
      return;
    }
    // Either a click (picks the tool) or the start of a drag
    this.drag = { piece: tool, from: null, startX: e.clientX, startY: e.clientY, ghost: null };
  }

  // ---------- Board ----------

  private onBoardDown(e: PointerEvent): void {
    if (!this.enabled || e.button !== 0) return;
    const index = squareAt(e.clientX, e.clientY);
    if (index === null) return;
    e.preventDefault();
    const piece = this.host.getSquare(index);
    if (piece) {
      this.drag = { piece, from: index, startX: e.clientX, startY: e.clientY, ghost: null };
    } else {
      this.applyTool(index);
    }
  }

  private onRightClick(e: MouseEvent): void {
    e.preventDefault();
    if (!this.enabled) return;
    const index = squareAt(e.clientX, e.clientY);
    if (index !== null) this.host.setSquare(index, null);
  }

  /** Plain click on a square: applies the selected tool. */
  private applyTool(index: number): void {
    if (this.tool === "eraser") this.host.setSquare(index, null);
    else if (this.tool) this.host.setSquare(index, this.tool);
  }

  // ---------- Drag ----------

  private onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD) return;
      d.ghost = makeGhost(d.piece);
    }
    d.ghost.style.left = `${e.clientX}px`;
    d.ghost.style.top = `${e.clientY}px`;
  }

  private onUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;

    if (!d.ghost) {
      // It was just a click
      if (d.from === null) this.setTool(d.piece); // in the palette: picks the piece
      else this.applyTool(d.from); // on a board piece: applies the tool (replace/erase)
      return;
    }
    d.ghost.remove();
    const target = squareAt(e.clientX, e.clientY);
    if (target === d.from) return;
    if (d.from !== null) this.host.setSquare(d.from, null); // leaves the source square
    if (target !== null) this.host.setSquare(target, d.piece); // off the board = removed
  }
}

/** Index (0..63, a8→h1) of the square under the screen point, or null if off the board. */
function squareAt(x: number, y: number): number | null {
  const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>(".sq");
  return cell?.dataset.square ? Number(cell.dataset.square) : null;
}

/** Piece image that follows the pointer while dragging. */
function makeGhost(piece: string): HTMLImageElement {
  const img = document.createElement("img");
  img.src = pieceSrc(piece);
  img.className = "drag-ghost";
  const cell = document.querySelector<HTMLElement>(".sq");
  const size = cell ? cell.getBoundingClientRect().width : 48;
  img.style.width = img.style.height = `${size}px`;
  document.body.append(img);
  return img;
}
