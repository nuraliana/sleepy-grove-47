// Word Grove — input: mouse and keyboard for planting a word.
// Click a plot cell to set where the word starts, then type the word (or
// click rack tiles). Enter plants it, Backspace takes a letter back, O flips
// the word across or down, Esc clears the preview. A letter can only be
// typed when the rack still holds a copy of it — letters already growing on
// a crossed cell are free, they are borrowed, not spent.
import { SIZE } from './state.js';

export function createInput(game, ui, hooks) {
  const { onChange, onPlant, onPass } = hooks;

  function cellsFor(text) {
    const cells = [];
    if (!ui.anchor) return cells;
    for (let i = 0; i < text.length; i += 1) {
      cells.push({
        row: ui.dir === 'H' ? ui.anchor.row : ui.anchor.row + i,
        col: ui.dir === 'H' ? ui.anchor.col + i : ui.anchor.col,
        letter: text[i],
      });
    }
    return cells;
  }

  function fits(text) {
    return cellsFor(text).every((cell) => cell.row >= 0 && cell.row < SIZE && cell.col >= 0 && cell.col < SIZE);
  }

  function rackHas(text) {
    const counts = {};
    for (const letter of game.rack) counts[letter] = (counts[letter] ?? 0) + 1;
    for (const cell of cellsFor(text)) {
      if (game.board[cell.row][cell.col]) continue; // crossed letters are free
      counts[cell.letter] = (counts[cell.letter] ?? 0) - 1;
      if (counts[cell.letter] < 0) return false;
    }
    return true;
  }

  function typeLetter(letter) {
    if (!ui.anchor) {
      game.message = { kind: 'info', text: 'Click a plot cell first — that is where your word starts.' };
      onChange();
      return;
    }
    const next = ui.text + letter;
    if (next.length > 7) return;
    if (!fits(next)) {
      game.message = { kind: 'bad', text: 'That word would run off the edge of the plot.' };
      onChange();
      return;
    }
    if (!rackHas(next)) {
      game.message = { kind: 'bad', text: `No ${letter.toUpperCase()} tile left in this round's rack.` };
      onChange();
      return;
    }
    ui.text = next;
    onChange();
  }

  function backspace() {
    ui.text = ui.text.slice(0, -1);
    onChange();
  }

  function clearPreview() {
    ui.text = '';
    ui.anchor = null;
    onChange();
  }

  function toggleDirection() {
    ui.dir = ui.dir === 'H' ? 'V' : 'H';
    if (ui.text && !fits(ui.text)) ui.text = '';
    onChange();
  }

  function clickCell(row, col) {
    if (ui.anchor && ui.anchor.row === row && ui.anchor.col === col) {
      toggleDirection();
      return;
    }
    ui.anchor = { row, col };
    ui.text = '';
    onChange();
  }

  function clickRackTile(letter) {
    typeLetter(letter);
  }

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'enter') {
      event.preventDefault();
      onPlant();
    } else if (key === 'backspace') {
      event.preventDefault();
      backspace();
    } else if (key === 'escape') {
      clearPreview();
    } else if (key === 'tab') {
      // Tab flips the direction; no letter key does, so every letter of the
      // alphabet stays typable (O used to flip and could never be typed).
      event.preventDefault();
      toggleDirection();
    } else if (/^[a-z]$/.test(key)) {
      typeLetter(key);
    }
  });

  return { clickCell, clickRackTile, typeLetter, backspace, clearPreview, toggleDirection, onPlant, onPass };
}
