/**
 * ChronoX – script.js
 * Stopwatch & Lap Timer logic
 */

/* ============================================================
   State
   ============================================================ */
const state = {
  isRunning:   false,
  isPaused:    false,
  startTime:   0,       // performance.now() snapshot at last (re)start
  elapsed:     0,       // accumulated ms before the last pause
  laps:        [],      // [{ number, time, split }]  newest-first
  lapCheckpoint: 0,     // elapsed ms at the last lap press
  intervalId:  null,
};

/* ============================================================
   DOM References
   ============================================================ */
const els = {
  hours:       document.getElementById('hours'),
  minutes:     document.getElementById('minutes'),
  seconds:     document.getElementById('seconds'),
  ms:          document.getElementById('milliseconds'),
  startBtn:    document.getElementById('startBtn'),
  pauseBtn:    document.getElementById('pauseBtn'),
  resetBtn:    document.getElementById('resetBtn'),
  lapBtn:      document.getElementById('lapBtn'),
  lapsList:    document.getElementById('lapsList'),
  lapsTable:   document.getElementById('lapsTable'),
  lapsEmpty:   document.getElementById('lapsEmpty'),
  lapsCountBadge: document.getElementById('lapsCountBadge'),
  totalLaps:   document.getElementById('totalLaps'),
  fastestLap:  document.getElementById('fastestLap'),
  slowestLap:  document.getElementById('slowestLap'),
  statusBadge: document.getElementById('statusBadge'),
  ring:        document.getElementById('stopwatchRing'),
  timeDisplay: document.querySelector('.time-display'),
  liveTime:    document.getElementById('liveTime'),
  liveDate:    document.getElementById('liveDate'),
};

/* ============================================================
   Formatting Helpers
   ============================================================ */

/** Pads a number to 2 digits */
const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');

/**
 * Converts milliseconds → { h, m, s, ms }
 * @param {number} total - milliseconds
 */
function msToComponents(total) {
  const ms  = total % 1000;
  const sec = Math.floor(total / 1000) % 60;
  const min = Math.floor(total / 60000) % 60;
  const hr  = Math.floor(total / 3600000);
  return { h: hr, m: min, s: sec, ms };
}

/**
 * Formats ms into HH:MM:SS:cs (centiseconds for display)
 * @param {number} total
 * @returns {string}
 */
function formatTime(total) {
  const { h, m, s, ms } = msToComponents(total);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}:${pad2(ms / 10)}`;
}

/* ============================================================
   Live Clock (header)
   ============================================================ */
function updateLiveClock() {
  const now   = new Date();
  const hh    = pad2(now.getHours());
  const mm    = pad2(now.getMinutes());
  const ss    = pad2(now.getSeconds());
  const days  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months= ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day   = days[now.getDay()];
  const month = months[now.getMonth()];
  const date  = now.getDate();
  const year  = now.getFullYear();

  els.liveTime.textContent = `${hh}:${mm}:${ss}`;
  els.liveDate.textContent = `${day}, ${month} ${date}, ${year}`;
}

setInterval(updateLiveClock, 1000);
updateLiveClock();

/* ============================================================
   Stopwatch Rendering
   ============================================================ */
function renderTime(ms) {
  const { h, m, s, ms: millis } = msToComponents(ms);
  els.hours.textContent   = pad2(h);
  els.minutes.textContent = pad2(m);
  els.seconds.textContent = pad2(s);
  els.ms.textContent      = pad2(millis / 10); // centiseconds
}

function tick() {
  const current = state.elapsed + (performance.now() - state.startTime);
  renderTime(current);
}

/* ============================================================
   Controls
   ============================================================ */
function start() {
  if (state.isRunning) return;

  state.startTime = performance.now();
  state.isRunning = true;
  state.isPaused  = false;

  state.intervalId = setInterval(tick, 16); // ~60fps

  setStatus('running');
  updateButtons();
}

function pause() {
  if (!state.isRunning) return;

  clearInterval(state.intervalId);
  state.elapsed += performance.now() - state.startTime;
  state.isRunning = false;
  state.isPaused  = true;

  setStatus('paused');
  updateButtons();
}

function reset() {
  clearInterval(state.intervalId);

  state.isRunning    = false;
  state.isPaused     = false;
  state.startTime    = 0;
  state.elapsed      = 0;
  state.lapCheckpoint = 0;
  state.laps         = [];

  renderTime(0);
  clearLaps();
  setStatus('ready');
  updateButtons();
}

function addLap() {
  if (!state.isRunning) return;

  const current = state.elapsed + (performance.now() - state.startTime);
  const lapTime = current - state.lapCheckpoint;

  state.lapCheckpoint = current;

  const lap = {
    number: state.laps.length + 1,
    time:   lapTime,
    split:  current,
  };

  // Insert newest at the front
  state.laps.unshift(lap);
  renderLaps();
}

/* ============================================================
   Status & Button State
   ============================================================ */
function setStatus(mode) {
  const badge = els.statusBadge;
  badge.classList.remove('is-running', 'is-paused');
  els.ring.classList.remove('is-running');
  els.timeDisplay.classList.remove('is-running');

  if (mode === 'running') {
    badge.textContent = 'Running';
    badge.classList.add('is-running');
    els.ring.classList.add('is-running');
    els.timeDisplay.classList.add('is-running');
  } else if (mode === 'paused') {
    badge.textContent = 'Paused';
    badge.classList.add('is-paused');
  } else {
    badge.textContent = 'Ready';
  }
}

function updateButtons() {
  const { isRunning, isPaused } = state;

  // Start: visible & enabled only when not running
  els.startBtn.disabled = isRunning;
  els.startBtn.querySelector('span').textContent = isPaused ? 'Resume' : 'Start';
  // Update icon for resume state
  els.startBtn.querySelector('.btn-icon').innerHTML = isPaused
    ? '<path d="M8 5v14l11-7z"/>'     // play
    : '<path d="M8 5v14l11-7z"/>';    // play

  // Pause: enabled only when running
  els.pauseBtn.disabled = !isRunning;

  // Lap: enabled only when running
  els.lapBtn.disabled = !isRunning;
}

/* ============================================================
   Lap Rendering
   ============================================================ */
function renderLaps() {
  const laps     = state.laps;
  const count    = laps.length;
  const hasLaps  = count > 0;

  // Show/hide empty state vs table
  els.lapsEmpty.style.display  = hasLaps ? 'none' : 'flex';
  els.lapsTable.hidden         = !hasLaps;

  // Badge
  els.lapsCountBadge.textContent = `${count} lap${count !== 1 ? 's' : ''}`;
  els.totalLaps.textContent      = count;

  if (!hasLaps) {
    els.fastestLap.textContent = '--:--:--';
    els.slowestLap.textContent = '--:--:--';
    return;
  }

  // Fastest / slowest (by lap time, not split)
  const times   = laps.map(l => l.time);
  const fastest = Math.min(...times);
  const slowest = Math.max(...times);

  els.fastestLap.textContent = formatTime(fastest);
  els.slowestLap.textContent = formatTime(slowest);

  // Rebuild rows
  els.lapsList.innerHTML = '';
  laps.forEach((lap) => {
    const isFastest = lap.time === fastest && count > 1;
    const isSlowest = lap.time === slowest && count > 1;
    const row = buildLapRow(lap, isFastest, isSlowest);
    els.lapsList.appendChild(row);
  });
}

function buildLapRow(lap, isFastest, isSlowest) {
  const tr = document.createElement('tr');
  tr.className = 'lap-row';

  // Lap number
  const tdNum = document.createElement('td');
  tdNum.textContent = `#${String(lap.number).padStart(2, '0')}`;

  // Lap time
  const tdTime = document.createElement('td');
  tdTime.textContent = formatTime(lap.time);

  // Split (total elapsed at this lap)
  const tdSplit = document.createElement('td');
  tdSplit.textContent = formatTime(lap.split);

  // Mark badge
  const tdMark = document.createElement('td');
  if (isFastest) {
    const badge = document.createElement('span');
    badge.className = 'lap-mark lap-mark--fastest';
    badge.textContent = 'Best';
    tdMark.appendChild(badge);
  } else if (isSlowest) {
    const badge = document.createElement('span');
    badge.className = 'lap-mark lap-mark--slowest';
    badge.textContent = 'Slow';
    tdMark.appendChild(badge);
  }

  tr.append(tdNum, tdTime, tdSplit, tdMark);
  return tr;
}

function clearLaps() {
  state.laps = [];
  renderLaps();
}

/* ============================================================
   Event Listeners – Buttons
   ============================================================ */
els.startBtn.addEventListener('click', start);
els.pauseBtn.addEventListener('click', pause);
els.resetBtn.addEventListener('click', reset);
els.lapBtn.addEventListener('click', addLap);

/* ============================================================
   Keyboard Shortcuts
   ============================================================ */
document.addEventListener('keydown', (e) => {
  // Ignore if typing in an input
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

  switch (e.code) {
    case 'Space':
      e.preventDefault();
      state.isRunning ? pause() : start();
      break;
    case 'KeyL':
      e.preventDefault();
      addLap();
      break;
    case 'KeyR':
      e.preventDefault();
      reset();
      break;
  }
});

/* ============================================================
   Init
   ============================================================ */
renderTime(0);
updateButtons();
renderLaps();
