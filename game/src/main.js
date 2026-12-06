// Archipelago Drift — main loop. Wires input, world rules, rendering, the
// interface and sound together; handles the title screen, the fixed-step
// simulation, camera follow, waypoint clicks and screenshot staging.

import { STEP } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createStarfield, drawScene, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { drawHud, drawDiscoveryLog, drawContextPrompt, drawStationShop, drawChart, drawTitleScreen, drawEndScreen } from './ui.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shotName = params.get('shot');

let state = createWorld(seed);
let stars = createStarfield(seed);
let screen = SCREEN_TITLE;
let showChart = false;
const input = createInput(canvas);
const audio = createAudio();

if (shotName) {
  const staged = stageShot(shotName, state);
  screen = staged.screen;
  statusLine.textContent = 'Archipelago Drift screenshot scene: ' + shotName;
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function view() {
  const lookX = state.ship.vx * 0.55;
  const lookY = state.ship.vy * 0.55;
  return {
    camX: state.ship.x + lookX,
    camY: state.ship.y + lookY,
    width: canvas.width,
    height: canvas.height,
  };
}

function announce() {
  const last = state.log[state.log.length - 1];
  if (last) statusLine.textContent = last.text;
}

function playEventSounds() {
  for (const event of state.events) {
    if (event === 'discovery') audio.discovery();
    else if (event === 'relic') audio.relic();
    else if (event === 'damage') audio.damage();
    else if (event === 'dock') audio.dock();
    else if (event === 'upgrade') audio.upgrade();
    else if (event === 'scanning' && state.scan) audio.scanPing(state.scan.progress / state.scan.seconds);
  }
  audio.setEngine(state.ship.thrusting);
  if (state.status === 'won') audio.win();
  if (state.status === 'lost') audio.lose();
}

function handleWaypointClick(currentView) {
  if (!input.takeClick()) return;
  audio.unlock();
  if (screen !== SCREEN_PLAY || state.dockedAt !== null) return;
  state.waypoint = {
    x: state.ship.x + (input.mouse.x - currentView.width / 2) + state.ship.vx * 0.55,
    y: state.ship.y + (input.mouse.y - currentView.height / 2) + state.ship.vy * 0.55,
  };
}

let lastTime = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const controls = input.readControls();
  const currentView = view();

  if (!shotName) {
    if (screen === SCREEN_TITLE && controls.startPressed) {
      screen = SCREEN_PLAY;
      audio.unlock();
    } else if (screen === SCREEN_OVER && controls.startPressed) {
      state = createWorld(seed + Math.floor(now / 1000) % 100000);
      stars = createStarfield(state.seed);
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_PLAY) {
      if (controls.mapPressed) showChart = !showChart;
      handleWaypointClick(currentView);
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepWorld(state, controls, STEP);
        accumulator -= STEP;
        if (state.status !== 'playing') {
          screen = SCREEN_OVER;
          break;
        }
      }
      playEventSounds();
      announce();
    }
  }

  const time = now / 1000;
  drawScene(ctx, currentView, state, stars, time);
  if (screen !== SCREEN_TITLE) {
    drawHud(ctx, currentView, state);
    drawDiscoveryLog(ctx, currentView, state);
    drawContextPrompt(ctx, currentView, state);
    drawStationShop(ctx, currentView, state);
    if (showChart) drawChart(ctx, currentView, state);
  }
  if (screen === SCREEN_TITLE) drawTitleScreen(ctx, currentView);
  if (screen === SCREEN_OVER) drawEndScreen(ctx, currentView, state);
}

requestAnimationFrame(frame);
