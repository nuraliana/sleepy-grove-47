// Word Grove — everything the player sees. DOM only; the rules live in state.js.
// The plot is a grid of buttons, planted letters grow green with a leaf dot,
// the gold middle cell is where the first word must take root, and a ghost
// preview shows the word being typed before it is planted.
import { CENTRE, SIZE } from './state.js';
import { LETTER_POINTS } from './words.js';
import { bestCrossing, longestWord } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

function cellKey(row, col) {
  return `${row}-${col}`;
}

/** Build the board grid and wire cell clicks to `onCell(row, col)`. */
export function createRenderer(onCell) {
  const boardEl = document.getElementById('board');
  const cells = new Map();
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cell';
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      if (row === CENTRE && col === CENTRE) cell.classList.add('centre');
      cell.addEventListener('click', () => onCell(row, col));
      boardEl.appendChild(cell);
      cells.set(cellKey(row, col), cell);
    }
  }
  return {
    cells,
    boardEl,
    rackEl: document.getElementById('rack'),
    messageEl: document.getElementById('message'),
    logEl: document.getElementById('log'),
    hudRound: document.getElementById('hud-round'),
    hudScore: document.getElementById('hud-score'),
    hudWords: document.getElementById('hud-words'),
    hudLongest: document.getElementById('hud-longest'),
    titleScreen: document.getElementById('title-screen'),
    endScreen: document.getElementById('end-screen'),
    endStats: document.getElementById('end-stats'),
    endBoard: document.getElementById('end-board'),
    dirBtn: document.getElementById('dir-btn'),
    plantBtn: document.getElementById('plant-btn'),
    clearBtn: document.getElementById('clear-btn'),
    passBtn: document.getElementById('pass-btn'),
  };
}

/** Paint the whole play screen from the game state and the pending placement. */
export function renderAll(view, game, ui) {
  const ghost = new Map();
  if (ui.anchor && ui.text) {
    for (let i = 0; i < ui.text.length; i += 1) {
      const row = ui.dir === 'H' ? ui.anchor.row : ui.anchor.row + i;
      const col = ui.dir === 'H' ? ui.anchor.col + i : ui.anchor.col;
      if (row >= 0 && row < SIZE && col >= 0 && col < SIZE) ghost.set(cellKey(row, col), ui.text[i]);
    }
  }
  const fresh = new Set();
  if (game.planted.length > 0) {
    const last = game.planted[game.planted.length - 1];
    for (let i = 0; i < last.word.length; i += 1) {
      const row = last.dir === 'H' ? last.row : last.row + i;
      const col = last.dir === 'H' ? last.col + i : last.col;
      fresh.add(cellKey(row, col));
    }
  }
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = view.cells.get(cellKey(row, col));
      const planted = game.board[row][col];
      const ghostLetter = ghost.get(cellKey(row, col));
      cell.classList.toggle('planted', !!planted);
      cell.classList.toggle('fresh', fresh.has(cellKey(row, col)));
      cell.classList.toggle('ghost', !planted && !!ghostLetter);
      cell.classList.toggle('cross', !!planted && !!ghostLetter);
      cell.classList.toggle('anchor', !!ui.anchor && ui.anchor.row === row && ui.anchor.col === col);
      const letter = planted ? planted.letter : ghostLetter ?? '';
      cell.textContent = letter ? letter.toUpperCase() : '';
      const points = letter ? LETTER_POINTS[letter] : 0;
      cell.dataset.points = letter ? String(points) : '';
      cell.setAttribute('aria-label', planted
        ? `Planted ${planted.letter.toUpperCase()}`
        : ghostLetter
          ? `Preview ${ghostLetter.toUpperCase()}`
          : `Empty plot row ${row + 1} column ${col + 1}`);
    }
  }

  // Rack: the seven tiles of this round, each with its letter points.
  view.rackEl.innerHTML = '';
  for (const letter of game.rack) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.innerHTML = `<span class="tile-letter">${letter.toUpperCase()}</span><span class="tile-points">${LETTER_POINTS[letter]}</span>`;
    view.rackEl.appendChild(tile);
  }

  view.hudRound.textContent = game.finished ? 'Done' : `Round ${game.round} / 10`;
  view.hudScore.textContent = String(game.score);
  view.hudWords.textContent = String(game.planted.length);
  const longest = longestWord(game);
  view.hudLongest.textContent = longest ? `${longest.word.toUpperCase()} (${longest.word.length})` : '—';
  view.messageEl.className = `message ${game.message.kind}`;
  view.messageEl.textContent = game.message.text;

  // Garden log: every word planted so far, newest first.
  view.logEl.innerHTML = '';
  if (game.planted.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'log-empty';
    empty.textContent = 'Nothing planted yet — the plot is waiting.';
    view.logEl.appendChild(empty);
  }
  for (const entry of [...game.planted].reverse()) {
    const item = document.createElement('li');
    item.innerHTML = `<span class="log-word">${entry.word.toUpperCase()}</span>` +
      `<span class="log-meta">R${entry.round} · ${entry.crossings} cross${entry.crossings === 1 ? '' : 'es'} · +${entry.score}</span>`;
    view.logEl.appendChild(item);
  }

  view.dirBtn.textContent = ui.dir === 'H' ? 'Direction: Across →' : 'Direction: Down ↓';
  const canPlant = ui.anchor && ui.text.length >= 3;
  view.plantBtn.disabled = !canPlant;
  view.clearBtn.disabled = !ui.text;
  view.passBtn.disabled = game.finished;
}

/** Show one of the three screens; the board stays visible behind the end screen. */
export function showScreen(view, screen) {
  view.titleScreen.classList.toggle('hidden', screen !== SCREEN_TITLE);
  view.endScreen.classList.toggle('hidden', screen !== SCREEN_END);
  view.plantBtn.disabled = screen !== SCREEN_PLAY;
  view.passBtn.disabled = screen !== SCREEN_PLAY;
}

/** Fill the end screen with the final garden, the stats and the word list. */
export function renderEnd(view, game) {
  const longest = longestWord(game);
  const best = bestCrossing(game);
  const totalCrossings = game.planted.reduce((sum, entry) => sum + entry.crossings, 0);
  const avg = game.planted.length > 0 ? (game.score / game.planted.length).toFixed(1) : '0.0';
  view.endStats.innerHTML =
    `<div class="stat"><span class="stat-num">${game.score}</span><span class="stat-label">Total score</span></div>` +
    `<div class="stat"><span class="stat-num">${game.planted.length}</span><span class="stat-label">Words planted</span></div>` +
    `<div class="stat"><span class="stat-num">${totalCrossings}</span><span class="stat-label">Crossings</span></div>` +
    `<div class="stat"><span class="stat-num">${longest ? longest.word.toUpperCase() : '—'}</span><span class="stat-label">Longest word</span></div>` +
    `<div class="stat"><span class="stat-num">${best ? `${best.word.toUpperCase()} ×${best.crossings}` : '—'}</span><span class="stat-label">Best crossing</span></div>` +
    `<div class="stat"><span class="stat-num">${avg}</span><span class="stat-label">Points per word</span></div>`;

  // The final garden, small: the same board, read-only. The longest word
  // stands out in gold so the harvest's showpiece is visible at a glance.
  const longestCells = new Set();
  if (longest) {
    for (let i = 0; i < longest.word.length; i += 1) {
      const row = longest.dir === 'H' ? longest.row : longest.row + i;
      const col = longest.dir === 'H' ? longest.col + i : longest.col;
      longestCells.add(`${row}-${col}`);
    }
  }
  view.endBoard.innerHTML = '';
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = document.createElement('div');
      cell.className = 'mini-cell';
      const planted = game.board[row][col];
      if (planted) {
        cell.classList.add('planted');
        cell.textContent = planted.letter.toUpperCase();
      }
      if (longestCells.has(`${row}-${col}`)) cell.classList.add('longest');
      view.endBoard.appendChild(cell);
    }
  }
}
