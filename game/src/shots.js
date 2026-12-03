// Word Grove — the screenshot scenes behind ?shot=start|play|end.
// Each scene plays the real rules forward from a seeded game, steered by a
// simple autopilot: it looks for the highest-scoring legal placement it can
// find — preferring words that cross the most growing words — and plants it.
// The same seed always grows the same garden, so the frame is what a short
// game really looks like.
import { CENTRE, ROUNDS, SIZE, plantWord, skipRound, validatePlacement } from './state.js';
import { WORDS } from './words.js';

/** Words grouped by the letters they contain, so the autopilot only tries
 * words that can possibly cross a letter already growing. */
const WORDS_BY_LETTER = (() => {
  const byLetter = {};
  for (const word of WORDS) {
    for (const letter of new Set(word)) {
      (byLetter[letter] ??= []).push(word);
    }
  }
  return byLetter;
})();

/** True when every letter of `word` is in the rack (each tile spent once). */
function rackCanSpell(rack, word) {
  const counts = {};
  for (const letter of rack) counts[letter] = (counts[letter] ?? 0) + 1;
  for (const letter of word) {
    counts[letter] = (counts[letter] ?? 0) - 1;
    if (counts[letter] < 0) return false;
  }
  return true;
}

/**
 * The best legal placement the autopilot can find this round: highest score,
 * ties broken toward more crossings. Round 1 tries every word the rack can
 * spell through the middle; later rounds only try words that contain a
 * letter already growing, placed so they cover it.
 */
export function findBestPlacement(game) {
  // A time budget keeps the end scene staging fast even as the garden fills.
  const deadline = performance.now() + 600;
  let best = null;
  const consider = (row, col, dir, word) => {
    const check = validatePlacement(game, { row, col, dir, text: word });
    if (!check.ok) return;
    const value = check.score * 10 + check.crossings;
    if (!best || value > best.value) best = { value, row, col, dir, word, crossings: check.crossings };
  };
  if (game.planted.length === 0) {
    for (const word of WORDS) {
      if (!rackCanSpell(game.rack, word)) continue;
      for (let i = 0; i < word.length; i += 1) {
        consider(CENTRE, CENTRE - i, 'H', word);
        consider(CENTRE - i, CENTRE, 'V', word);
      }
      if (best && best.value > 300) break; // a strong first word is enough
    }
    return best;
  }
  outer:
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = game.board[row][col];
      if (!cell) continue;
      for (const word of WORDS_BY_LETTER[cell.letter] ?? []) {
        for (let i = 0; i < word.length; i += 1) {
          if (word[i] !== cell.letter) continue;
          consider(row, col - i, 'H', word);
          consider(row - i, col, 'V', word);
        }
        // A triple crossing is a showpiece: take it and stop looking.
        if (best && best.crossings >= 3) break outer;
      }
      if (performance.now() > deadline) break outer;
    }
  }
  return best;
}

/** Play one round with the autopilot; pass when nothing legal can grow. */
function playRound(game) {
  const best = findBestPlacement(game);
  // plantWord reads placement.text; the autopilot finds `word`, so map it.
  if (best) plantWord(game, { row: best.row, col: best.col, dir: best.dir, text: best.word });
  else skipRound(game);
}

/**
 * Set `game` to the named scene and return the screen to show and the
 * pending placement (ghost preview) to paint over it.
 */
export function stageShot(name, game, ui) {
  if (name === 'play') {
    for (let round = 0; round < 4; round += 1) playRound(game);
    // Round 5, mid-thought: a strong word previewed but not yet planted,
    // so the frame shows the ghost, the rack and the last feedback.
    const best = findBestPlacement(game);
    if (best) {
      ui.anchor = { row: best.row, col: best.col };
      ui.dir = best.dir;
      ui.text = best.word;
    }
    return { screen: 'play' };
  }
  if (name === 'end') {
    while (!game.finished) playRound(game);
    return { screen: 'end' };
  }
  return { screen: 'title' };
}

export { ROUNDS };
