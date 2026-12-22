/**
 * Daily Chess Puzzles — bite-sized Mate-in-1 tactical challenges (100% offline!).
 */

export const CHESS_PUZZLES = [
  {
    id: 'back_rank_1',
    title: 'Back Rank Mate',
    hint: 'Slide your Rook all the way to the top rank!',
    turn: 'w',
    solution: { from: 'e1', to: 'e8' },
    board: (() => {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      b[0][6] = 'bk'; b[1][5] = 'bp'; b[1][6] = 'bp'; b[1][7] = 'bp';
      b[7][4] = 'wr'; b[7][6] = 'wk';
      return b;
    })(),
  },
  {
    id: 'queen_kiss_1',
    title: 'Royal Finish',
    hint: 'Bring your Queen right in front of the Black King — defended by your Bishop!',
    turn: 'w',
    solution: { from: 'h5', to: 'f7' },
    board: (() => {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      b[0][4] = 'bk'; b[1][3] = 'bp'; b[1][4] = 'bp'; b[1][6] = 'bp';
      b[3][7] = 'wq'; b[4][2] = 'wb'; b[7][4] = 'wk';
      return b;
    })(),
  },
  {
    id: 'ladder_mate_1',
    title: 'Two-Rook Ladder',
    hint: 'Cut off the final escape rank with the lower Rook!',
    turn: 'w',
    solution: { from: 'a2', to: 'a8' },
    board: (() => {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      b[0][4] = 'bk'; b[1][7] = 'wr'; b[6][0] = 'wr'; b[7][4] = 'wk';
      return b;
    })(),
  },
];

export function getDailyPuzzle() {
  const day = Math.floor(Date.now() / 86400000);
  return CHESS_PUZZLES[day % CHESS_PUZZLES.length];
}
