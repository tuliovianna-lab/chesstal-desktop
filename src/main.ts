// Main screen: takes the image (drop, paste or file), calls Rust and shows the result.

import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { renderBoard, renderGrid, renderPalette } from "./board";
import { PositionEditor } from "./editor";
import { fromBlackSide, fullFen, guessBlackSide, lichessUrl, possibleCastling, type Square } from "./fen";

/** Response of the `scan_bytes` command (see src-tauri/src/scan.rs). */
interface ScanResult {
  squares: Square[];
  xs: number[];
  ys: number[];
  level: "gradient" | "scene";
  score: number;
  ms: number;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ui = {
  drop: $<HTMLDivElement>("drop"),
  hint: $<HTMLDivElement>("drop-hint"),
  preview: $<HTMLDivElement>("preview"),
  img: $<HTMLImageElement>("preview-img"),
  grid: document.getElementById("grid") as unknown as SVGSVGElement,
  file: $<HTMLInputElement>("file"),
  status: $<HTMLParagraphElement>("status"),
  board: $<HTMLDivElement>("board"),
  fen: $<HTMLInputElement>("fen"),
  copy: $<HTMLButtonElement>("copy"),
  lichess: $<HTMLButtonElement>("lichess"),
  flip: $<HTMLButtonElement>("flip"),
  clear: $<HTMLButtonElement>("clear"),
  side: $<HTMLButtonElement>("side"),
  edit: $<HTMLButtonElement>("edit"),
  boardWrap: $<HTMLDivElement>("board-wrap"),
  turn: $<HTMLButtonElement>("turn"),
  turnKing: $<HTMLImageElement>("turn-king"),
  turnLabel: $<HTMLSpanElement>("turn-label"),
  paletteTop: $<HTMLDivElement>("palette-top"),
  paletteBottom: $<HTMLDivElement>("palette-bottom"),
};

const castleBoxes = [...document.querySelectorAll<HTMLInputElement>("input[data-castle]")];

/** The squares in the order they appear in the image (top-left first), as the network read them. */
let imageOrder: Square[] = Array(64).fill(null);
/** The actual position, a8→h1 (depends on which side the diagram was drawn from). */
let squares: Square[] = imageOrder;
/** View only: board drawn with Black at the bottom. */
let blackAtBottom = false;
/** Which side the diagram was drawn from (renames the squares). */
let blackSide = false;
/** Who moves. */
let turn: "w" | "b" = "w";
let busy = false;

/** The position editor changes `squares` directly and keeps `imageOrder` in sync. */
const editor = new PositionEditor(
  {
    getSquare: (i) => squares[i],
    setSquare: (i, piece) => {
      squares = [...squares];
      squares[i] = piece;
      imageOrder = blackSide ? fromBlackSide(squares) : squares; // reversing is its own inverse
      dropImpossibleCastling();
      refresh();
    },
    toolChanged: () => refresh(),
  },
  ui.board,
  [ui.paletteTop, ui.paletteBottom],
);

// ---------- Image input ----------

async function handleFile(file: Blob): Promise<void> {
  if (busy) return;
  if (!file.type.startsWith("image/")) {
    setStatus("This does not look like an image (PNG, JPEG or WebP).", true);
    return;
  }
  busy = true;
  showPreview(file);
  setStatus("Recognizing…");
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await invoke<ScanResult>("scan_bytes", bytes);
    applyResult(result);
  } catch (e) {
    setStatus(`Failed: ${e}`, true);
  } finally {
    busy = false;
  }
}

function showPreview(file: Blob): void {
  if (ui.img.src) URL.revokeObjectURL(ui.img.src);
  ui.img.src = URL.createObjectURL(file);
  ui.grid.replaceChildren();
  ui.hint.hidden = true;
  ui.preview.hidden = false;
}

function applyResult(r: ScanResult): void {
  imageOrder = r.squares;
  renderGrid(ui.grid, r.xs, r.ys);
  const guessed = guessBlackSide(imageOrder);
  setDiagramSide(guessed);
  const where = r.level === "scene" ? "found inside the image" : "cropped board";
  const side = guessed ? " · diagram drawn from Black's side (detected)" : "";
  setStatus(`Done in ${r.ms} ms · ${where} · grid confidence ${r.score.toFixed(2)}${side}`);
}

/**
 * Sets which side the diagram was drawn from. The pieces stay where they are in the picture;
 * only the square names change. The on-screen board follows, so it looks like the image.
 */
function setDiagramSide(side: boolean): void {
  blackSide = side;
  squares = side ? fromBlackSide(imageOrder) : imageOrder;
  blackAtBottom = side;
  const castling = possibleCastling(squares);
  castleBoxes.forEach((b) => (b.checked = castling.includes(b.dataset.castle!)));
  refresh();
}

/** Unchecks castling rights the edited position no longer allows (never checks one by itself). */
function dropImpossibleCastling(): void {
  const possible = possibleCastling(squares);
  castleBoxes.forEach((b) => {
    if (!possible.includes(b.dataset.castle!)) b.checked = false;
  });
}

function setTurn(t: "w" | "b"): void {
  turn = t;
  ui.turn.setAttribute("aria-checked", String(t === "b"));
  ui.turnKing.src = `/pieces/${t}K.svg`;
  ui.turnLabel.textContent = t === "w" ? "White" : "Black";
  refresh();
}

// ---------- Output: board and FEN ----------

function currentFen(): string {
  const castling = castleBoxes.filter((b) => b.checked).map((b) => b.dataset.castle).join("");
  return fullFen(squares, { turn, castling });
}

function refresh(): void {
  renderBoard(ui.board, squares, blackAtBottom);
  // Each color's palette sits next to that color's pieces
  renderPalette(ui.paletteTop, blackAtBottom ? "w" : "b", editor.tool);
  renderPalette(ui.paletteBottom, blackAtBottom ? "b" : "w", editor.tool);
  ui.board.classList.toggle("placing", editor.tool !== null);
  const hasPieces = squares.some(Boolean);
  ui.fen.value = hasPieces ? currentFen() : "";
  ui.copy.disabled = ui.lichess.disabled = !hasPieces;
}

function setStatus(text: string, error = false): void {
  ui.status.textContent = text;
  ui.status.classList.toggle("error", error);
}

// ---------- Events ----------

function wireEvents(): void {
  // Drag and drop (Tauri's native drag-drop is turned off in tauri.conf.json,
  // so the page receives the file like a regular browser)
  ui.drop.addEventListener("dragover", (e) => {
    e.preventDefault();
    ui.drop.classList.add("over");
  });
  ui.drop.addEventListener("dragleave", () => ui.drop.classList.remove("over"));
  ui.drop.addEventListener("drop", (e) => {
    e.preventDefault();
    ui.drop.classList.remove("over");
    const file = e.dataTransfer?.files[0];
    if (file) handleFile(file);
  });

  // Paste a screenshot from the clipboard
  document.addEventListener("paste", (e) => {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
    const file = item?.getAsFile();
    if (file) handleFile(file);
  });

  // Choose a file
  ui.file.addEventListener("change", () => {
    const file = ui.file.files?.[0];
    if (file) handleFile(file);
    ui.file.value = "";
  });

  // Options that only change the FEN (no re-scan needed)
  ui.turn.addEventListener("click", () => setTurn(turn === "w" ? "b" : "w"));
  ui.clear.addEventListener("click", () => {
    squares = Array(64).fill(null);
    imageOrder = squares;
    castleBoxes.forEach((b) => (b.checked = false));
    refresh();
  });
  document.querySelectorAll("input[data-castle]").forEach((el) =>
    el.addEventListener("change", refresh),
  );
  // Diagram side: renames the squares (and changes the FEN)
  ui.side.addEventListener("click", () => setDiagramSide(!blackSide));
  // Pencil: turns edit mode on/off
  ui.edit.addEventListener("click", () => {
    const on = !editor.enabled;
    editor.setEnabled(on);
    ui.edit.setAttribute("aria-pressed", String(on));
    ui.boardWrap.classList.toggle("editing", on);
    document.querySelector(".app")!.classList.toggle("editing", on);
  });
  // Rotate: view only, board and pieces together; the FEN does not change
  ui.flip.addEventListener("click", () => {
    blackAtBottom = !blackAtBottom;
    refresh();
  });

  ui.copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(ui.fen.value);
    ui.copy.textContent = "Copied!";
    setTimeout(() => (ui.copy.textContent = "Copy"), 1200);
  });
  ui.lichess.addEventListener("click", () => openUrl(lichessUrl(ui.fen.value, blackAtBottom)));
}

wireEvents();
refresh();
