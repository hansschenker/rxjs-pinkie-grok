import './style.css';
import { fromEvent, animationFrames, merge } from 'rxjs';
import { map, filter, scan, startWith, share, tap, take } from 'rxjs/operators';

// --- Types ---
interface Coin {
  x: number;
  y: number;
  collected: boolean;
}

interface GameState {
  y: number;          // Pinky vertical position (from top)
  vy: number;         // vertical velocity
  onGround: boolean;
  score: number;
  coins: Coin[];
  lastJump: number;
  lastCollect: number;
}

// --- Constants ---
const GROUND_Y = 340;
const PINKY_X = 120;
const PINKY_RADIUS = 22;
const GRAVITY = 0.6;
const JUMP_VELOCITY = -12;
const COIN_RADIUS = 10;

// --- Audio (simple Web Audio beeps) ---
const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();

function playTone(frequency: number, duration = 0.15, type: OscillatorType = 'square') {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

const playJump = () => playTone(440, 0.12, 'square');
const playCollect = () => playTone(880, 0.18, 'sine');

// --- Canvas ---
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const scoreEl = document.getElementById('score')!;

// --- Initial coins ---
function createCoins(): Coin[] {
  return [
    { x: 280, y: 280, collected: false },
    { x: 420, y: 220, collected: false },
    { x: 560, y: 260, collected: false },
    { x: 680, y: 180, collected: false },
  ];
}

const initialState: GameState = {
  y: GROUND_Y - PINKY_RADIUS,
  vy: 0,
  onGround: true,
  score: 0,
  coins: createCoins(),
  lastJump: 0,
  lastCollect: 0,
};

// --- Input ---
const spacePressed$ = fromEvent<KeyboardEvent>(document, 'keydown').pipe(
  filter((e) => e.code === 'Space' && !e.repeat),
  tap((e) => e.preventDefault()),
  map(() => true),
  share()
);

// --- Game tick (animation frames) ---
const ticks$ = animationFrames().pipe(
  map(({ elapsed }) => elapsed / 1000), // seconds
  share()
);

// --- State machine ---
const state$ = merge(
  ticks$.pipe(map((t) => ({ type: 'tick' as const, t }))),
  spacePressed$.pipe(map(() => ({ type: 'jump' as const })))
).pipe(
  scan((state, event): GameState => {
    const next = { ...state, coins: state.coins.map(c => ({ ...c })) };

    if (event.type === 'jump') {
      if (next.onGround) {
        next.vy = JUMP_VELOCITY;
        next.onGround = false;
        next.lastJump = performance.now();
        playJump();
      }
      return next;
    }

    // tick / physics
    const dt = 1; // we treat each frame as ~1 unit (frame-rate independent would need real dt)

    // Gravity
    if (!next.onGround) {
      next.vy += GRAVITY * dt;
    }

    next.y += next.vy * dt;

    // Landing
    const groundContact = GROUND_Y - PINKY_RADIUS;
    if (next.y >= groundContact) {
      next.y = groundContact;
      next.vy = 0;
      next.onGround = true;
    } else {
      next.onGround = false;
    }

    // Coin collection
    next.coins.forEach((coin) => {
      if (coin.collected) return;
      const dx = PINKY_X - coin.x;
      const dy = next.y - coin.y;
      if (Math.hypot(dx, dy) < PINKY_RADIUS + COIN_RADIUS) {
        coin.collected = true;
        next.score += 1;
        next.lastCollect = performance.now();
        playCollect();
      }
    });

    return next;
  }, initialState),
  startWith(initialState),
  share()
);

// --- Render ---
state$.subscribe((state) => {
  // clear
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // ground
  ctx.fillStyle = '#2d4a3e';
  ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
  ctx.strokeStyle = '#4a6a5a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.lineTo(canvas.width, GROUND_Y);
  ctx.stroke();

  // coins
  state.coins.forEach((coin) => {
    if (coin.collected) return;
    ctx.beginPath();
    ctx.arc(coin.x, coin.y, COIN_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd700';
    ctx.fill();
    ctx.strokeStyle = '#ffaa00';
    ctx.lineWidth = 2;
    ctx.stroke();
    // shine
    ctx.beginPath();
    ctx.arc(coin.x - 3, coin.y - 3, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#fff8';
    ctx.fill();
  });

  // Pinky
  const isJumping = !state.onGround;
  ctx.beginPath();
  ctx.arc(PINKY_X, state.y, PINKY_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = isJumping ? '#ff6b9d' : '#ff4d8d';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // eyes
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PINKY_X - 7, state.y - 6, 4, 0, Math.PI * 2);
  ctx.arc(PINKY_X + 7, state.y - 6, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(PINKY_X - 6, state.y - 5, 2, 0, Math.PI * 2);
  ctx.arc(PINKY_X + 8, state.y - 5, 2, 0, Math.PI * 2);
  ctx.fill();

  // score
  scoreEl.textContent = `Score: ${state.score}`;

  // jump flash
  if (performance.now() - state.lastJump < 150) {
    ctx.fillStyle = '#ffffff33';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
});

// Resume audio on first interaction
fromEvent(document, 'click').pipe(take(1)).subscribe(() => audioCtx.resume());
fromEvent(document, 'keydown').pipe(take(1)).subscribe(() => audioCtx.resume());

// Prevent page scroll on space
fromEvent<KeyboardEvent>(document, 'keydown')
  .pipe(filter((e) => e.code === 'Space'))
  .subscribe((e) => e.preventDefault());

console.log('Pinky game started — RxJS reactive Gherkin scenarios ready.');
