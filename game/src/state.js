// Word Grove — game state and rules. Pure logic, no DOM here.
// The garden is an 11x11 plot. Each round the player gets 7 fresh letter
// tiles and plants ONE word. The first word must touch the middle of the
// plot; every word after that must CROSS at least one word already growing.
// Crossings are the whole game: each shared letter is a crossing, and each
// crossing pays a bonus. Words that touch side-by-side without crossing are
// not allowed, and every word formed — the main word and any short word a
// new letter completes across it — must be a real word from words.js.
import { BAG_COUNT, LETTER_POINTS, WORD_SET } from './words.js';

export const SIZE = 11;
export const ROUNDS = 10;
export const RACK_SIZE = 7;
export const CENTRE = 5;
export const CROSS_BONUS = 8;
export const FIRST_WORD_BONUS = 5;

/** Small deterministic RNG so a seed always grows the same garden. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function freshBag(rng) {
  const bag = [];
  for (const [letter, count] of Object.entries(BAG_COUNT)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  // Shuffle with the game's own RNG, not Math.random, so seeds reproduce.
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function createGame(seed) {
  const rng = mulberry32(seed);
  const game = {
    seed,
    rng,
    bag: freshBag(rng),
    board: Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null)),
    round: 1,
    rack: [],
    score: 0,
    planted: [],
    passes: 0,
    finished: false,
    // Last thing that happened, for the feedback line: { kind: 'ok'|'bad'|'info', text }
    message: { kind: 'info', text: 'Plant your first word through the middle of the plot.' },
  };
  drawRack(game);
  return game;
}

function drawRack(game) {
  while (game.rack.length < RACK_SIZE) {
    if (game.bag.length === 0) game.bag = freshBag(game.rng);
    game.rack.push(game.bag.pop());
  }
}

/** Cells of a placement, in order: [{ row, col, letter }]. */
export function placementCells(placement) {
  const cells = [];
  for (let i = 0; i < placement.text.length; i += 1) {
    cells.push({
      row: placement.dir === 'H' ? placement.row : placement.row + i,
      col: placement.dir === 'H' ? placement.col + i : placement.col,
      letter: placement.text[i],
    });
  }
  return cells;
}

function countLetters(letters) {
  const counts = {};
  for (const letter of letters) counts[letter] = (counts[letter] ?? 0) + 1;
  return counts;
}

/**
 * Check a placement against the board, the rack and the word list.
 * Returns { ok, reason } or, when ok, the full breakdown the scorer needs.
 */
export function validatePlacement(game, placement) {
  const text = (placement.text ?? '').toLowerCase();
  if (text.length < 3) return { ok: false, reason: 'Words need at least 3 letters.' };
  if (text.length > 7) return { ok: false, reason: 'Words are at most 7 letters long.' };
  if (!/^[a-z]+$/.test(text)) return { ok: false, reason: 'Letters only, please.' };
  const cells = placementCells({ ...placement, text });
  for (const cell of cells) {
    if (cell.row < 0 || cell.row >= SIZE || cell.col < 0 || cell.col >= SIZE) {
      return { ok: false, reason: 'That word runs off the edge of the plot.' };
    }
  }
  if (!WORD_SET.has(text)) return { ok: false, reason: `"${text.toUpperCase()}" is not in the garden's word list.` };

  // The word may not butt into a letter at either end: words only touch by crossing.
  const before = placement.dir === 'H'
    ? { row: placement.row, col: placement.col - 1 }
    : { row: placement.row - 1, col: placement.col };
  const after = placement.dir === 'H'
    ? { row: placement.row, col: placement.col + text.length }
    : { row: placement.row + text.length, col: placement.col };
  for (const edge of [before, after]) {
    if (edge.row >= 0 && edge.row < SIZE && edge.col >= 0 && edge.col < SIZE && game.board[edge.row][edge.col]) {
      return { ok: false, reason: 'Words may only touch by crossing, not end to end.' };
    }
  }

  let crossings = 0;
  let coversCentre = false;
  const needed = [];
  for (const cell of cells) {
    const existing = game.board[cell.row][cell.col];
    if (existing) {
      if (existing.letter !== cell.letter) {
        return { ok: false, reason: `The ${cell.letter.toUpperCase()} clashes with the ${existing.letter.toUpperCase()} already growing there.` };
      }
      crossings += 1;
    } else {
      needed.push(cell.letter);
    }
    if (cell.row === CENTRE && cell.col === CENTRE) coversCentre = true;
  }
  if (needed.length === 0) return { ok: false, reason: 'That word is already growing here.' };
  if (game.planted.length === 0) {
    if (!coversCentre) return { ok: false, reason: 'The first word must grow through the middle of the plot (the gold cell).' };
  } else if (crossings === 0) {
    return { ok: false, reason: 'Every new word must cross a word already growing.' };
  }

  const rackCounts = countLetters(game.rack);
  for (const letter of needed) {
    rackCounts[letter] = (rackCounts[letter] ?? 0) - 1;
    if (rackCounts[letter] < 0) return { ok: false, reason: `You do not have a ${letter.toUpperCase()} tile this round.` };
  }

  // Cross-words: any short word a new letter completes across the main word
  // must be a real word too. The shared letter is already on the board, so a
  // cross-word only counts when a new letter has a neighbour across the word.
  const crossWords = [];
  for (const cell of cells) {
    if (game.board[cell.row][cell.col]) continue; // crossed letters make no new cross-word
    const dr = placement.dir === 'H' ? 1 : 0;
    const dc = placement.dir === 'H' ? 0 : 1;
    let r0 = cell.row;
    let c0 = cell.col;
    while (r0 - dr >= 0 && c0 - dc >= 0 && game.board[r0 - dr][c0 - dc]) { r0 -= dr; c0 -= dc; }
    let r1 = cell.row;
    let c1 = cell.col;
    while (r1 + dr < SIZE && c1 + dc < SIZE && game.board[r1 + dr][c1 + dc]) { r1 += dr; c1 += dc; }
    const length = (placement.dir === 'H' ? r1 - r0 : c1 - c0) + 1;
    if (length < 2) continue;
    let word = '';
    let extraPoints = 0;
    for (let step = 0; step < length; step += 1) {
      const r = r0 + dr * step;
      const c = c0 + dc * step;
      const letter = (r === cell.row && c === cell.col) ? cell.letter : game.board[r][c].letter;
      word += letter;
      if (!(r === cell.row && c === cell.col)) extraPoints += LETTER_POINTS[letter];
    }
    if (!WORD_SET.has(word)) {
      return { ok: false, reason: `That would also spell "${word.toUpperCase()}" across the word — and that is not a word here.` };
    }
    crossWords.push({ word, points: extraPoints });
  }

  const letterPoints = [...text].reduce((sum, letter) => sum + LETTER_POINTS[letter], 0);
  const crossWordPoints = crossWords.reduce((sum, w) => sum + w.points, 0);
  const lengthBonus = Math.max(0, text.length - 4) * 2;
  const crossingBonus = crossings * CROSS_BONUS;
  const firstBonus = game.planted.length === 0 ? FIRST_WORD_BONUS : 0;
  const score = letterPoints + crossWordPoints + lengthBonus + crossingBonus + firstBonus;
  return {
    ok: true,
    word: text,
    cells,
    needed,
    crossings,
    crossWords,
    score,
    breakdown: { letterPoints, crossWordPoints, lengthBonus, crossingBonus, firstBonus },
  };
}

/** Plant a validated word: write it to the board, pay the points, next round. */
export function plantWord(game, placement) {
  const check = validatePlacement(game, placement);
  if (!check.ok) {
    game.message = { kind: 'bad', text: check.reason };
    return check;
  }
  for (const cell of check.cells) {
    if (!game.board[cell.row][cell.col]) game.board[cell.row][cell.col] = { letter: cell.letter, round: game.round };
  }
  const rackCounts = countLetters(game.rack);
  for (const letter of check.needed) {
    const index = game.rack.indexOf(letter);
    if (index !== -1) game.rack.splice(index, 1);
    rackCounts[letter] -= 1;
  }
  game.score += check.score;
  game.planted.push({
    word: check.word,
    score: check.score,
    crossings: check.crossings,
    round: game.round,
    row: placement.row,
    col: placement.col,
    dir: placement.dir,
  });
  const parts = [`${check.word.toUpperCase()} planted for ${check.score} points`];
  if (check.crossings > 0) parts.push(`${check.crossings} crossing${check.crossings > 1 ? 's' : ''} (+${check.breakdown.crossingBonus})`);
  if (check.crossWords.length > 0) parts.push(`also grew ${check.crossWords.map((w) => w.word.toUpperCase()).join(', ')}`);
  game.message = { kind: 'ok', text: parts.join(' — ') + '.' };
  advanceRound(game);
  return { ...check, planted: true };
}

/** Pass the round: no word, no points, fresh tiles next round. */
export function skipRound(game) {
  game.passes += 1;
  game.message = { kind: 'info', text: `Round ${game.round} passed — the soil rests, fresh tiles next round.` };
  advanceRound(game);
  return { ok: true, passed: true };
}

function advanceRound(game) {
  game.round += 1;
  if (game.round > ROUNDS) {
    game.finished = true;
    return;
  }
  game.rack = [];
  drawRack(game);
}

export function longestWord(game) {
  let best = null;
  for (const entry of game.planted) {
    if (!best || entry.word.length > best.word.length) best = entry;
  }
  return best;
}

export function bestCrossing(game) {
  let best = null;
  for (const entry of game.planted) {
    if (!best || entry.crossings > best.crossings) best = entry;
  }
  return best;
}

/** How many tiles of each letter the rack holds, for the tile display. */
export function rackLetters(game) {
  return [...game.rack];
}
