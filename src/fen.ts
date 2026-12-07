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

/**
 * Reinterpreta as casas de um diagrama desenhado do lado das pretas.
 *
 * A rede lê a imagem de cima para baixo, como se a8 estivesse no canto superior esquerdo.
 * Se o diagrama está do lado das pretas, esse canto é na verdade h1: as peças continuam
 * onde estão na figura, só os nomes das casas mudam. Na lista a8→h1, isso é inverter a ordem.
 */
export function fromBlackSide(imageOrder: Square[]): Square[] {
  return [...imageOrder].reverse();
}

/**
 * Palpite: o diagrama está desenhado do lado das pretas?
 *
 * Olha a altura média (na figura) dos reis e peões de cada cor. Do lado das brancas, as peças
 * brancas ficam embaixo; se elas estão claramente em cima, o diagrama provavelmente está
 * invertido. É só um palpite: o usuário pode corrigir na tela.
 */
export function guessBlackSide(imageOrder: Square[]): boolean {
  const rows = { white: [] as number[], black: [] as number[] };
  imageOrder.forEach((piece, i) => {
    if (!piece || !"KkPp".includes(piece)) return;
    (piece === piece.toUpperCase() ? rows.white : rows.black).push(Math.floor(i / 8));
  });
  if (!rows.white.length || !rows.black.length) return false;
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  // Linha 0 = topo da figura. Brancas acima das pretas por mais de uma fileira → invertido.
  return mean(rows.white) < mean(rows.black) - 1;
}

/** Link de análise do Lichess, com o tabuleiro na mesma orientação da tela. */
export function lichessUrl(fen: string, blackAtBottom: boolean): string {
  const color = blackAtBottom ? "black" : "white";
  return `https://lichess.org/analysis/standard/${fen.replace(/ /g, "_")}?color=${color}`;
}
