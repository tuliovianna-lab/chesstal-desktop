// Tela principal: recebe a imagem (soltar, colar ou escolher), chama o Rust e mostra o resultado.

import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { renderBoard, renderGrid, renderPalette } from "./board";
import { PositionEditor } from "./editor";
import { fromBlackSide, fullFen, guessBlackSide, lichessUrl, possibleCastling, type Square } from "./fen";

/** Resposta do comando `scan_bytes` (ver src-tauri/src/scan.rs). */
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

/** As casas na ordem em que aparecem na imagem (canto superior esquerdo primeiro), como a rede leu. */
let imageOrder: Square[] = Array(64).fill(null);
/** A posição de verdade, a8→h1 (depende de que lado o diagrama foi desenhado). */
let squares: Square[] = imageOrder;
/** Só visualização: tabuleiro desenhado com as pretas embaixo. */
let blackAtBottom = false;
/** De que lado o diagrama foi desenhado (muda os nomes das casas). */
let blackSide = false;
/** Quem joga. */
let turn: "w" | "b" = "w";
let busy = false;

/** O editor de posição mexe direto em `squares` e mantém `imageOrder` em dia. */
const editor = new PositionEditor(
  {
    getSquare: (i) => squares[i],
    setSquare: (i, piece) => {
      squares = [...squares];
      squares[i] = piece;
      imageOrder = blackSide ? fromBlackSide(squares) : squares; // inverter é a própria volta
      dropImpossibleCastling();
      refresh();
    },
    toolChanged: () => refresh(),
  },
  ui.board,
  [ui.paletteTop, ui.paletteBottom],
);

// ---------- Entrada da imagem ----------

async function handleFile(file: Blob): Promise<void> {
  if (busy) return;
  if (!file.type.startsWith("image/")) {
    setStatus("Isso não parece uma imagem (PNG, JPEG ou WebP).", true);
    return;
  }
  busy = true;
  showPreview(file);
  setStatus("Reconhecendo…");
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await invoke<ScanResult>("scan_bytes", bytes);
    applyResult(result);
  } catch (e) {
    setStatus(`Falhou: ${e}`, true);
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
  const where = r.level === "scene" ? "achado dentro da imagem" : "tabuleiro recortado";
  const side = guessed ? " · diagrama visto pelas pretas (detectado)" : "";
  setStatus(`Pronto em ${r.ms} ms · ${where} · confiança da grade ${r.score.toFixed(2)}${side}`);
}

/**
 * Define de que lado o diagrama foi desenhado. As peças continuam onde estão na figura;
 * só os nomes das casas mudam. O tabuleiro da tela acompanha, para ficar igual à imagem.
 */
function setDiagramSide(side: boolean): void {
  blackSide = side;
  squares = side ? fromBlackSide(imageOrder) : imageOrder;
  blackAtBottom = side;
  const castling = possibleCastling(squares);
  castleBoxes.forEach((b) => (b.checked = castling.includes(b.dataset.castle!)));
  refresh();
}

/** Desmarca roques que a posição editada não permite mais (nunca marca sozinho). */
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
  ui.turnLabel.textContent = t === "w" ? "Brancas" : "Pretas";
  refresh();
}

// ---------- Saída: tabuleiro e FEN ----------

function currentFen(): string {
  const castling = castleBoxes.filter((b) => b.checked).map((b) => b.dataset.castle).join("");
  return fullFen(squares, { turn, castling });
}

function refresh(): void {
  renderBoard(ui.board, squares, blackAtBottom);
  // A paleta de cada cor fica do lado das peças dessa cor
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

// ---------- Eventos ----------

function wireEvents(): void {
  // Arrastar e soltar (o drag-drop nativo do Tauri está desligado no tauri.conf.json,
  // para a página receber o arquivo como um navegador comum)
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

  // Colar um print da área de transferência
  document.addEventListener("paste", (e) => {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
    const file = item?.getAsFile();
    if (file) handleFile(file);
  });

  // Escolher arquivo
  ui.file.addEventListener("change", () => {
    const file = ui.file.files?.[0];
    if (file) handleFile(file);
    ui.file.value = "";
  });

  // Opções que só mudam o FEN (não precisam escanear de novo)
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
  // Lado do diagrama: muda os nomes das casas (e o FEN)
  ui.side.addEventListener("click", () => setDiagramSide(!blackSide));
  // Lápis: liga/desliga o modo editar
  ui.edit.addEventListener("click", () => {
    const on = !editor.enabled;
    editor.setEnabled(on);
    ui.edit.setAttribute("aria-pressed", String(on));
    ui.boardWrap.classList.toggle("editing", on);
    document.querySelector(".app")!.classList.toggle("editing", on);
  });
  // Girar: só a visualização, tabuleiro e peças juntos; o FEN não muda
  ui.flip.addEventListener("click", () => {
    blackAtBottom = !blackAtBottom;
    refresh();
  });

  ui.copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(ui.fen.value);
    ui.copy.textContent = "Copiado!";
    setTimeout(() => (ui.copy.textContent = "Copiar"), 1200);
  });
  ui.lichess.addEventListener("click", () => openUrl(lichessUrl(ui.fen.value, blackAtBottom)));
}

wireEvents();
refresh();
