// Builds the FEN (the text notation of a position) from the 64 squares.

/** A square: FEN letter of the piece ("K", "p"...) or null if empty. Order: a8 → h1. */
export type Square = string | null;

/** The FEN fields that cannot be seen in the image. */
export interface FenOptions {
  turn: "w" | "b";
  /** Subset of "KQkq", in order; empty = no castling. */
  castling: string;
}

/** Just the placement field: eight ranks separated by "/", empty squares counted as digits. */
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

/** The full FEN. En passant and move counters use the defaults ("-", 0, 1). */
export function fullFen(squares: Square[], opts: FenOptions): string {
  return `${placement(squares)} ${opts.turn} ${opts.castling || "-"} - 0 1`;
}

/**
 * Castling rights the position still allows: king and rook on their initial squares.
 * Just a suggestion; the user can uncheck them (the image does not show whether they moved).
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
 * Re-reads the squares of a diagram drawn from Black's side.
 *
 * The network reads the image top to bottom, as if a8 were at the top-left corner.
 * If the diagram is drawn from Black's side, that corner is actually h1: the pieces stay where
 * they are in the picture, only the square names change. In the a8→h1 list, that is a reversal.
 */
export function fromBlackSide(imageOrder: Square[]): Square[] {
  return [...imageOrder].reverse();
}

/**
 * Guess: is the diagram drawn from Black's side?
 *
 * Looks at the average height (in the picture) of each color's king and pawns. From White's side,
 * White's pieces are at the bottom; if they are clearly at the top, the diagram is probably
 * flipped. Just a guess: the user can correct it on screen.
 */
export function guessBlackSide(imageOrder: Square[]): boolean {
  const rows = { white: [] as number[], black: [] as number[] };
  imageOrder.forEach((piece, i) => {
    if (!piece || !"KkPp".includes(piece)) return;
    (piece === piece.toUpperCase() ? rows.white : rows.black).push(Math.floor(i / 8));
  });
  if (!rows.white.length || !rows.black.length) return false;
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  // Row 0 = top of the picture. White above Black by more than one rank → flipped.
  return mean(rows.white) < mean(rows.black) - 1;
}

/** Lichess analysis link, with the board in the same orientation as the screen. */
export function lichessUrl(fen: string, blackAtBottom: boolean): string {
  const color = blackAtBottom ? "black" : "white";
  return `https://lichess.org/analysis/standard/${fen.replace(/ /g, "_")}?color=${color}`;
}
