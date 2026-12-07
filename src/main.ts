// Tela principal: recebe a imagem (soltar, colar ou escolher), chama o Rust e mostra o resultado.

import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { renderBoard, renderGrid } from "./board";
import { fullFen, lichessUrl, possibleCastling, rotate180, type Square } from "./fen";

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
  rotate: $<HTMLButtonElement>("rotate"),
};

const castleBoxes = [...document.querySelectorAll<HTMLInputElement>("input[data-castle]")];

/** As casas atuais (já com o giro, se houver). */
let squares: Square[] = Array(64).fill(null);
let busy = false;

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
  squares = r.squares;
  renderGrid(ui.grid, r.xs, r.ys);
  const castling = possibleCastling(squares);
  castleBoxes.forEach((b) => (b.checked = castling.includes(b.dataset.castle!)));
  const where = r.level === "scene" ? "achado dentro da imagem" : "tabuleiro recortado";
  setStatus(`Pronto em ${r.ms} ms · ${where} · confiança da grade ${r.score.toFixed(2)}`);
  refresh();
}

// ---------- Saída: tabuleiro e FEN ----------

function currentFen(): string {
  const turn = (document.querySelector<HTMLInputElement>("input[name=turn]:checked")?.value ?? "w") as "w" | "b";
  const castling = castleBoxes.filter((b) => b.checked).map((b) => b.dataset.castle).join("");
  return fullFen(squares, { turn, castling });
}

function refresh(): void {
  renderBoard(ui.board, squares);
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
  document.querySelectorAll("input[name=turn], input[data-castle]").forEach((el) =>
    el.addEventListener("change", refresh),
  );
  ui.rotate.addEventListener("click", () => {
    squares = rotate180(squares);
    castleBoxes.forEach((b) => (b.checked = possibleCastling(squares).includes(b.dataset.castle!)));
    refresh();
  });

  ui.copy.addEventListener("click", async () => {
    await navigator.clipboard.writeText(ui.fen.value);
    ui.copy.textContent = "Copiado!";
    setTimeout(() => (ui.copy.textContent = "Copiar"), 1200);
  });
  ui.lichess.addEventListener("click", () => openUrl(lichessUrl(ui.fen.value)));
}

wireEvents();
refresh();
