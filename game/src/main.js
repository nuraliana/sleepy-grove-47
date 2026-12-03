// Word Grove — boot and screen flow.
// ?seed=N fixes the tile bag. ?shot=start|play|end (with &seed=N) stages
// that scene instead of starting a live game, paints it twice and sets
// window.__shotReady for a screenshot. Otherwise the title screen waits for
// the player, play runs round by round, and round 10 ends on the harvest.
import { ROUNDS, createGame, mulberry32, plantWord, skipRound } from './state.js';
import { createInput } from './input.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, createRenderer, renderAll, renderEnd, showScreen } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const status = document.getElementById('status');
const startBtn = document.getElementById('start-btn');
const againBtn = document.getElementById('again-btn');
const endWords = document.getElementById('end-words');

let game = createGame(seed);
let ui = { anchor: null, dir: 'H', text: '' };
let screen = SCREEN_TITLE;
let view;

function announce(message) {
  status.textContent = message;
}

function render() {
  renderAll(view, game, ui);
}

function toPlayScreen() {
  screen = SCREEN_PLAY;
  showScreen(view, SCREEN_PLAY);
  render();
  announce(`Round ${game.round} of ${ROUNDS}. Plant a word.`);
}

function toEndScreen() {
  screen = SCREEN_END;
  renderEnd(view, game);
  const words = game.planted.map((entry) => entry.word.toUpperCase()).join(', ');
  endWords.innerHTML = game.planted.length > 0
    ? `<b>Words grown:</b> ${words}.`
    : 'No words grew this time — the plot stayed bare.';
  showScreen(view, SCREEN_END);
  render();
  announce(`Harvest time. Final score ${game.score}.`);
}

function plant() {
  if (screen !== SCREEN_PLAY || game.finished) return;
  if (!ui.anchor || ui.text.length < 3) {
    game.message = { kind: 'info', text: 'Click a plot cell, type a word of 3 or more letters, then plant it.' };
    render();
    return;
  }
  const result = plantWord(game, { row: ui.anchor.row, col: ui.anchor.col, dir: ui.dir, text: ui.text });
  ui.text = '';
  ui.anchor = null;
  if (result.ok && game.finished) toEndScreen();
  else render();
}

function pass() {
  if (screen !== SCREEN_PLAY || game.finished) return;
  skipRound(game);
  ui.text = '';
  ui.anchor = null;
  if (game.finished) toEndScreen();
  else render();
}

function newGame() {
  const freshSeed = Math.floor(mulberry32(Date.now() & 0xffffffff)() * 4294967296);
  game = createGame(freshSeed);
  ui = { anchor: null, dir: 'H', text: '' };
  toPlayScreen();
}

function runShot(name) {
  const scene = stageShot(name, game, ui);
  screen = scene.screen;
  if (screen === SCREEN_END) {
    renderEnd(view, game);
    const words = game.planted.map((entry) => entry.word.toUpperCase()).join(', ');
    endWords.innerHTML = game.planted.length > 0
      ? `<b>Words grown:</b> ${words}.`
      : 'No words grew this time — the plot stayed bare.';
  }
  showScreen(view, screen);
  let painted = 0;
  function paint() {
    render();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  // Input was created once at boot (window.__groveInput); reuse it so the
  // keyboard handler is registered exactly once.
  const input = window.__groveInput;
  view.dirBtn.addEventListener('click', () => input.toggleDirection());
  view.plantBtn.addEventListener('click', plant);
  view.clearBtn.addEventListener('click', () => input.clearPreview());
  view.passBtn.addEventListener('click', pass);
  startBtn.addEventListener('click', toPlayScreen);
  againBtn.addEventListener('click', newGame);
  // Rack tiles are clickable letters too.
  view.rackEl.addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (!tile) return;
    input.clickRackTile(tile.querySelector('.tile-letter').textContent.toLowerCase());
  });
  showScreen(view, SCREEN_TITLE);
  render();
  announce('Word Grove. Press Start planting to begin.');
}

// The renderer builds the board once; input needs it for cell clicks.
view = createRenderer((row, col) => {
  if (screen !== SCREEN_PLAY) return;
  // createInput is only built in runGame; stash the handler until then.
  if (window.__groveInput) window.__groveInput.clickCell(row, col);
});

// Exposed for the live game loop and for screenshot-time checks.
window.__grove = { get game() { return game; }, get ui() { return ui; }, get screen() { return screen; } };

if (shot) {
  // Shot mode still needs the buttons wired for a complete page, but no
  // live input loop: the scene is staged and painted, then it waits.
  const input = createInput(game, ui, { onChange: render, onPlant: plant, onPass: pass });
  window.__groveInput = input;
  view.dirBtn.addEventListener('click', () => input.toggleDirection());
  view.plantBtn.addEventListener('click', plant);
  view.clearBtn.addEventListener('click', () => input.clearPreview());
  view.passBtn.addEventListener('click', pass);
  startBtn.addEventListener('click', toPlayScreen);
  againBtn.addEventListener('click', newGame);
  runShot(shot);
} else {
  const input = createInput(game, ui, { onChange: render, onPlant: plant, onPass: pass });
  window.__groveInput = input;
  runGame();
}
