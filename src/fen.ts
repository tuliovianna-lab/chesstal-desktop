// Montagem do FEN (a notação textual da posição) a partir das 64 casas.

/** Uma casa: letra FEN da peça ("K", "p"...) ou null se vazia. Ordem: a8 → h1. */
export type Square = string | null;

/** Os campos do FEN que não dá para ver na imagem. */
export interface FenOptions {
  turn: "w" | "b";
  /** Subconjunto de "KQkq", na ordem; vazio = sem roque. */
  castling: string;
}

/** Só a parte da posição: oito fileiras separadas por "/", vazias contadas em número. */
export function placement(squares: Square[]): string {
  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let row = "";
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const piece = squares[r * 8 + c];
      if (piece) {
        if (empty) row += empty;
        row += piece;
        empty = 0;
      } else {
        empty++;
      }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  return rows.join("/");
}

/** O FEN completo. En passant e contadores de lances ficam no padrão ("-", 0, 1). */
export function fullFen(squares: Square[], opts: FenOptions): string {
  return `${placement(squares)} ${opts.turn} ${opts.castling || "-"} - 0 1`;
}

/**
 * Roques que a posição ainda permite: rei e torre nas casas iniciais.
 * Serve de sugestão; o usuário pode desmarcar (a imagem não mostra se eles já se moveram).
 */
export function possibleCastling(squares: Square[]): string {
  const at = (sq: string) => squares[(8 - Number(sq[1])) * 8 + (sq.charCodeAt(0) - 97)];
  let out = "";
  if (at("e1") === "K" && at("h1") === "R") out += "K";
  if (at("e1") === "K" && at("a1") === "R") out += "Q";
  if (at("e8") === "k" && at("h8") === "r") out += "k";
  if (at("e8") === "k" && at("a8") === "r") out += "q";
  return out;
}

/** O tabuleiro visto do outro lado: inverte a ordem das 64 casas. */
export function rotate180(squares: Square[]): Square[] {
  return [...squares].reverse();
}

/** Link de análise do Lichess para a posição. */
export function lichessUrl(fen: string): string {
  return `https://lichess.org/analysis/standard/${fen.replace(/ /g, "_")}`;
}
