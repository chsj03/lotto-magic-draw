/**
 * Lotto Magic Draw - Core Application Logic
 */

// Sound Manager using Web Audio API
class SoundEffectManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playPop(pitchMultiplier = 1.0) {
    if (!this.enabled) return;
    this.init();
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    // Frequency sweep from 150Hz to 600Hz
    osc.frequency.setValueAtTime(150 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(500 * pitchMultiplier, now + 0.12);
    
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playShake() {
    if (!this.enabled) return;
    this.init();
    
    const now = this.ctx.currentTime;
    // Synthesize short white noise tick
    const bufferSize = this.ctx.sampleRate * 0.05; // 50ms
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000 + Math.random() * 500;
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    
    noise.start(now);
    noise.stop(now + 0.05);
  }

  playSuccess() {
    if (!this.enabled) return;
    this.init();
    
    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      
      gain.gain.setValueAtTime(0.15, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
      
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.25);
    });
  }
}

const sounds = new SoundEffectManager();

// Seeded PRNG for Horoscope Drawings
class SeededRandom {
  constructor(seedString) {
    let hash = 0;
    for (let i = 0; i < seedString.length; i++) {
      hash = seedString.charCodeAt(i) + ((hash << 5) - hash);
    }
    this.seed = hash;
  }

  // Returns pseudo-random float between 0 and 1
  next() {
    const x = Math.sin(this.seed++) * 10000;
    return x - Math.floor(x);
  }

  // Returns integer in [min, max] inclusive
  nextInt(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
}

// Dream Interpreter Dictionary
const DREAM_DICTIONARY = {
  "돼지": [8, 12, 17, 24, 38],
  "똥": [2, 4, 15, 27, 39],
  "조상": [1, 9, 14, 25, 41],
  "조상님": [1, 9, 14, 25, 41],
  "불": [3, 11, 28, 35, 42],
  "화재": [3, 11, 28, 35, 42],
  "물": [5, 10, 19, 32, 43],
  "홍수": [5, 10, 19, 32, 43],
  "황금": [7, 21, 24, 30, 44],
  "금": [7, 21, 24, 30, 44],
  "뱀": [4, 13, 23, 33, 44],
  "대통령": [1, 3, 9, 18, 30, 35],
  "피": [6, 12, 22, 36, 45],
  "돈": [7, 10, 14, 29, 42],
  "지폐": [7, 10, 14, 29, 42],
  "보석": [11, 21, 31, 41],
  "용": [3, 5, 12, 24, 33, 41],
  "죽음": [4, 14, 24, 34, 44],
  "무덤": [4, 14, 24, 34, 44],
  "아기": [1, 3, 7, 15, 26],
  "집": [9, 13, 21, 34, 42],
  "바다": [5, 15, 25, 35, 45],
  "하늘": [6, 16, 26, 36],
  "호랑이": [3, 9, 22, 38],
  "가족": [1, 10, 19, 28],
  "머리카락": [12, 19, 29, 40],
  "강": [5, 12, 20, 30],
  "우물": [5, 9, 19, 39],
  "자동차": [14, 28, 35, 42],
  "싸움": [12, 18, 26, 30]
};

// Main State Variables
let currentTab = 'mode-random';
let isDrawing = false;
let historyTickets = [];
let savedFavorites = [];

// Custom mode selection selections
let customFixed = new Set();
let customExcluded = new Set();

// Currently active dream search numbers
let activeDreamNumbers = [];

// Load state from LocalStorage
function loadLocalStorage() {
  const historyData = localStorage.getItem('lotto_history');
  if (historyData) {
    try {
      historyTickets = JSON.parse(historyData);
    } catch (e) {
      historyTickets = [];
    }
  }

  const favoritesData = localStorage.getItem('lotto_favorites');
  if (favoritesData) {
    try {
      savedFavorites = JSON.parse(favoritesData);
    } catch (e) {
      savedFavorites = [];
    }
  }

  const soundPref = localStorage.getItem('lotto_sound_enabled');
  if (soundPref !== null) {
    sounds.enabled = soundPref === 'true';
    updateSoundButtonUI();
  }
}

// Save state to LocalStorage
function saveHistory() {
  localStorage.setItem('lotto_history', JSON.stringify(historyTickets));
  renderHistoryList();
}

function saveFavorites() {
  localStorage.setItem('lotto_favorites', JSON.stringify(savedFavorites));
  renderFavoritesList();
}

// Official Lotto Ball Color Getter
function getBallColorClass(num) {
  if (num >= 1 && num <= 10) return 'lotto-ball-yellow';
  if (num >= 11 && num <= 20) return 'lotto-ball-blue';
  if (num >= 21 && num <= 30) return 'lotto-ball-red';
  if (num >= 31 && num <= 40) return 'lotto-ball-gray';
  if (num >= 41 && num <= 45) return 'lotto-ball-green';
  return '';
}

// Generate standard lotto numbers (1-45, 6 numbers, sorted + 1 bonus number)
function generateNumbers(mode, config = {}) {
  let mainNumbers = [];
  let bonusNumber = null;

  if (mode === 'mode-random') {
    // Pure Random
    const pool = Array.from({ length: 45 }, (_, i) => i + 1);
    while (mainNumbers.length < 6) {
      const idx = Math.floor(Math.random() * pool.length);
      mainNumbers.push(pool.splice(idx, 1)[0]);
    }
    mainNumbers.sort((a, b) => a - b);
    
    // Pick bonus from remaining
    const bonusIdx = Math.floor(Math.random() * pool.length);
    bonusNumber = pool[bonusIdx];
  }
  else if (mode === 'mode-balanced') {
    // Balanced filters mode
    let attempts = 0;
    const maxAttempts = 1000;
    
    const chkOddEven = document.getElementById('chk-filter-oddeven').checked;
    const chkHighLow = document.getElementById('chk-filter-highlow').checked;
    const chkSum = document.getElementById('chk-filter-sum').checked;
    const chkConsecutive = document.getElementById('chk-filter-consecutive').checked;

    while (attempts < maxAttempts) {
      attempts++;
      const pool = Array.from({ length: 45 }, (_, i) => i + 1);
      const tempMain = [];
      while (tempMain.length < 6) {
        const idx = Math.floor(Math.random() * pool.length);
        tempMain.push(pool.splice(idx, 1)[0]);
      }
      tempMain.sort((a, b) => a - b);

      // Check Odd/Even (Odd: 1, 3, ... Even: 2, 4, ...)
      if (chkOddEven) {
        const odds = tempMain.filter(n => n % 2 !== 0).length;
        // Acceptable ratios: 2:4, 3:3, 4:2 odds
        if (odds < 2 || odds > 4) continue;
      }

      // Check High/Low (Low: 1-22, High: 23-45)
      if (chkHighLow) {
        const lows = tempMain.filter(n => n <= 22).length;
        // Acceptable ratios: 2:4, 3:3, 4:2 lows
        if (lows < 2 || lows > 4) continue;
      }

      // Check Sum Range (100 - 175)
      if (chkSum) {
        const sum = tempMain.reduce((acc, curr) => acc + curr, 0);
        if (sum < 100 || sum > 175) continue;
      }

      // Check Consecutive (No 3 consecutive numbers)
      if (chkConsecutive) {
        let hasConsecutive3 = false;
        for (let i = 0; i < tempMain.length - 2; i++) {
          if (tempMain[i+1] === tempMain[i] + 1 && tempMain[i+2] === tempMain[i] + 2) {
            hasConsecutive3 = true;
            break;
          }
        }
        if (hasConsecutive3) continue;
      }

      // If matches all checked filters
      mainNumbers = tempMain;
      const bonusIdx = Math.floor(Math.random() * pool.length);
      bonusNumber = pool[bonusIdx];
      break;
    }

    // Fallback if filters are too strict or failed
    if (mainNumbers.length === 0) {
      return generateNumbers('mode-random');
    }
  }
  else if (mode === 'mode-dream') {
    // Dream Keyword Mode (Include keyword numbers, fill the rest randomly)
    let pool = Array.from({ length: 45 }, (_, i) => i + 1);
    
    // Check if we have active dream numbers locked in
    const chosenDreamNums = config.dreamNums || activeDreamNumbers || [];
    const fixedNums = chosenDreamNums.slice(0, 5); // Max 5 fixed
    
    // Add fixed numbers to main set
    fixedNums.forEach(num => {
      mainNumbers.push(num);
      // Remove from pool
      const poolIdx = pool.indexOf(num);
      if (poolIdx !== -1) pool.splice(poolIdx, 1);
    });

    // Fill the remaining slots
    while (mainNumbers.length < 6) {
      const idx = Math.floor(Math.random() * pool.length);
      mainNumbers.push(pool.splice(idx, 1)[0]);
    }
    mainNumbers.sort((a, b) => a - b);
    
    const bonusIdx = Math.floor(Math.random() * pool.length);
    bonusNumber = pool[bonusIdx];
  }
  else if (mode === 'mode-zodiac') {
    // Zodiac & Birthdate Horoscope (Seed-based drawing)
    const birthVal = document.getElementById('birth-date').value;
    const zodiacVal = document.getElementById('zodiac-sign').value;
    const todayStr = new Date().toISOString().split('T')[0]; // Format: YYYY-MM-DD
    
    // Unique seed for this person for today
    const seedString = `${birthVal}_${zodiacVal}_${todayStr}`;
    const rng = new SeededRandom(seedString);
    
    const pool = Array.from({ length: 45 }, (_, i) => i + 1);
    while (mainNumbers.length < 6) {
      const idx = rng.nextInt(0, pool.length - 1);
      mainNumbers.push(pool.splice(idx, 1)[0]);
    }
    mainNumbers.sort((a, b) => a - b);
    
    const bonusIdx = rng.nextInt(0, pool.length - 1);
    bonusNumber = pool[bonusIdx];
  }
  else if (mode === 'mode-custom') {
    // Custom Filter: Fixed numbers are added, Excluded are removed from pool
    let pool = Array.from({ length: 45 }, (_, i) => i + 1);
    
    // Remove excluded numbers from pool
    pool = pool.filter(n => !customExcluded.has(n));
    
    // Add fixed numbers to main list
    customFixed.forEach(n => {
      // Ensure we only add if pool contained it (should not be excluded)
      if (!customExcluded.has(n) && mainNumbers.length < 6) {
        mainNumbers.push(n);
        // Remove from current draw pool
        const idx = pool.indexOf(n);
        if (idx !== -1) pool.splice(idx, 1);
      }
    });

    // Verify pool is large enough
    if (pool.length < (6 - mainNumbers.length + 1)) {
      // Fallback: reset exclusions if not enough numbers
      pool = Array.from({ length: 45 }, (_, i) => i + 1).filter(n => !mainNumbers.includes(n));
    }

    // Fill remaining
    while (mainNumbers.length < 6) {
      const idx = Math.floor(Math.random() * pool.length);
      mainNumbers.push(pool.splice(idx, 1)[0]);
    }
    mainNumbers.sort((a, b) => a - b);

    // Bonus ball from remaining pool
    const bonusIdx = Math.floor(Math.random() * pool.length);
    bonusNumber = pool[bonusIdx];
  }

  return { mainNumbers, bonusNumber };
}

// Trigger Cage Mixing Animation
function animateCageSpheres() {
  const cageSphere = document.getElementById('cage-sphere');
  const innerBallsWrap = document.getElementById('inner-balls');
  
  // Clear previous inner balls
  innerBallsWrap.innerHTML = '';
  cageSphere.classList.add('shaking');

  // Spawn ~24 decorative small balls to bounce inside cage
  const ballColors = ['#fbbf24', '#2563eb', '#dc2626', '#475569', '#16a34a'];
  const ballsCount = 25;
  const spawnedBalls = [];

  for (let i = 0; i < ballsCount; i++) {
    const ball = document.createElement('div');
    ball.className = 'inner-ball';
    
    // Random initial positions within the sphere
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * 65; // Cage boundary radius
    const x = Math.cos(angle) * distance + 90; // centering
    const y = Math.sin(angle) * distance + 90;
    
    ball.style.left = `${x}px`;
    ball.style.top = `${y}px`;
    ball.style.setProperty('--ball-color', ballColors[i % ballColors.length]);
    
    innerBallsWrap.appendChild(ball);
    
    // Save physics state
    spawnedBalls.push({
      element: ball,
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 15,
      vy: (Math.random() - 0.5) * 15
    });
  }

  // Animation ticks for the mixing cage
  let frame = 0;
  const maxFrames = 75; // ~1.25s
  
  function updatePhysics() {
    if (frame >= maxFrames) {
      cageSphere.classList.remove('shaking');
      innerBallsWrap.innerHTML = ''; // Clear simulation balls
      return;
    }
    frame++;

    // Synthesize shake noise ticks periodically
    if (frame % 3 === 0) {
      sounds.playShake();
    }

    spawnedBalls.forEach(b => {
      // Update position
      b.x += b.vx;
      b.y += b.vy;

      // Apply friction and gravity-like bounce
      b.vy += 0.2; // down gravity pull

      // Bounce off circular cage walls (center is at 90,90, radius is ~80)
      const dx = b.x - 90;
      const dy = b.y - 90;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist > 78) {
        // Normal vector from wall
        const nx = dx / dist;
        const ny = dy / dist;
        
        // Reflect velocity vector
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.9;
        b.vy = (b.vy - 2 * dot * ny) * 0.9;
        
        // Push back inside
        b.x = 90 + nx * 77;
        b.y = 90 + ny * 77;
      }

      b.element.style.transform = `translate(${b.x - 90}px, ${b.y - 90}px)`;
    });

    requestAnimationFrame(updatePhysics);
  }

  updatePhysics();
}

// Perform Drawing Animation & Render Results
function triggerLotteryDraw() {
  if (isDrawing) return;
  isDrawing = true;

  // Toggle button loading state
  const btnDraw = document.getElementById('btn-draw');
  btnDraw.disabled = true;
  btnDraw.classList.add('loading');
  btnDraw.querySelector('.btn-text').innerText = '번호 추첨 진행 중...';

  // Prepare result slots
  const ballsRow = document.getElementById('balls-row');
  ballsRow.innerHTML = `
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot placeholder">?</div>
    <div class="ball-slot bonus-slot placeholder">?</div>
  `;

  // Start shaking the cage
  animateCageSpheres();

  // Generate target numbers
  let configObj = {};
  if (currentTab === 'mode-dream') {
    configObj.dreamNums = activeDreamNumbers;
  }
  const drawResult = generateNumbers(currentTab, configObj);
  const mainNumbers = drawResult.mainNumbers;
  const bonusNumber = drawResult.bonusNumber;

  // Draw balls sequentially after cage mixing completes (~1.2s)
  const drawStartDelay = 1200;
  const sequentialDelay = 400;

  // Draw Main Numbers
  mainNumbers.forEach((num, index) => {
    setTimeout(() => {
      const slots = ballsRow.querySelectorAll('.ball-slot');
      const targetSlot = slots[index];
      
      targetSlot.classList.remove('placeholder');
      targetSlot.classList.add(getBallColorClass(num), 'ball-pop');
      targetSlot.innerText = num;
      
      sounds.playPop(0.8 + (index * 0.1));
    }, drawStartDelay + (index * sequentialDelay));
  });

  // Draw Bonus Number
  setTimeout(() => {
    const slots = ballsRow.querySelectorAll('.ball-slot');
    const targetSlot = slots[6]; // Bonus slot
    
    targetSlot.classList.remove('placeholder');
    targetSlot.classList.add(getBallColorClass(bonusNumber), 'ball-pop');
    targetSlot.innerText = bonusNumber;
    
    sounds.playPop(1.5);
    sounds.playSuccess();

    // Enable button again
    btnDraw.disabled = false;
    btnDraw.classList.remove('loading');
    btnDraw.querySelector('.btn-text').innerText = '행운의 번호 추출하기';
    isDrawing = false;

    // Add to History
    const ticketId = 'ticket_' + Date.now();
    const newTicket = {
      id: ticketId,
      numbers: mainNumbers,
      bonus: bonusNumber,
      mode: getModeLabel(currentTab),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      pinned: false
    };

    historyTickets.unshift(newTicket); // add to top
    // Limit history count to 20 for cleaner performance
    if (historyTickets.length > 20) {
      historyTickets.pop();
    }
    
    saveHistory();
    calculateStatistics(mainNumbers);
  }, drawStartDelay + (6 * sequentialDelay));
}

// Convert Technical Mode String to User-Friendly Label
function getModeLabel(mode) {
  switch (mode) {
    case 'mode-random': return '무작위';
    case 'mode-balanced': return '균형필터';
    case 'mode-dream': return '꿈해몽';
    case 'mode-zodiac': return '사주/운세';
    case 'mode-custom': return '수동조합';
    default: return '일반';
  }
}

// Calculate Statistics of Current Draw
function calculateStatistics(numbers) {
  const statsPanel = document.getElementById('stats-panel');
  statsPanel.classList.remove('hidden');

  // 1. Sum Range
  const sum = numbers.reduce((a, b) => a + b, 0);
  const sumEl = document.getElementById('stat-sum');
  const sumStatus = document.getElementById('stat-sum-status');
  sumEl.innerText = sum;
  // Ideal Sum is 100 to 175
  if (sum >= 100 && sum <= 175) {
    sumStatus.innerText = '안정적';
    sumStatus.className = 'stat-badge good';
  } else {
    sumStatus.innerText = '극단적';
    sumStatus.className = 'stat-badge warn';
  }

  // 2. Odd : Even Ratio
  const odds = numbers.filter(n => n % 2 !== 0).length;
  const evens = 6 - odds;
  const oddEvenEl = document.getElementById('stat-oddeven');
  const oddEvenStatus = document.getElementById('stat-oddeven-status');
  oddEvenEl.innerText = `${odds}:${evens}`;
  
  if (odds >= 2 && odds <= 4) {
    oddEvenStatus.innerText = '이상적';
    oddEvenStatus.className = 'stat-badge good';
  } else {
    oddEvenStatus.innerText = '비정상';
    oddEvenStatus.className = 'stat-badge warn';
  }

  // 3. High : Low Ratio (Low: 1-22, High: 23-45)
  const lows = numbers.filter(n => n <= 22).length;
  const highs = 6 - lows;
  const highLowEl = document.getElementById('stat-highlow');
  const highLowStatus = document.getElementById('stat-highlow-status');
  highLowEl.innerText = `${highs}:${lows}`;

  if (lows >= 2 && lows <= 4) {
    highLowStatus.innerText = '이상적';
    highLowStatus.className = 'stat-badge good';
  } else {
    highLowStatus.innerText = '비정상';
    highLowStatus.className = 'stat-badge warn';
  }

  // 4. Consecutive Pairs
  let consecutiveCount = 0;
  for (let i = 0; i < numbers.length - 1; i++) {
    if (numbers[i+1] === numbers[i] + 1) {
      consecutiveCount++;
    }
  }
  const consecEl = document.getElementById('stat-consecutive');
  const consecStatus = document.getElementById('stat-consecutive-status');
  consecEl.innerText = consecutiveCount === 0 ? '없음' : `${consecutiveCount}쌍`;
  
  if (consecutiveCount <= 1) {
    consecStatus.innerText = '최적';
    consecStatus.className = 'stat-badge good';
  } else {
    consecStatus.innerText = '과다';
    consecStatus.className = 'stat-badge warn';
  }

  // 5. Distribution Bar Chart
  const distribution = { yellow: 0, blue: 0, red: 0, gray: 0, green: 0 };
  numbers.forEach(n => {
    if (n >= 1 && n <= 10) distribution.yellow++;
    else if (n >= 11 && n <= 20) distribution.blue++;
    else if (n >= 21 && n <= 30) distribution.red++;
    else if (n >= 31 && n <= 40) distribution.gray++;
    else if (n >= 41 && n <= 45) distribution.green++;
  });

  const percentMultiplier = 100 / 6;
  document.getElementById('dist-yellow').style.width = `${distribution.yellow * percentMultiplier}%`;
  document.getElementById('dist-blue').style.width = `${distribution.blue * percentMultiplier}%`;
  document.getElementById('dist-red').style.width = `${distribution.red * percentMultiplier}%`;
  document.getElementById('dist-gray').style.width = `${distribution.gray * percentMultiplier}%`;
  document.getElementById('dist-green').style.width = `${distribution.green * percentMultiplier}%`;
}

// Render the Recommended Tickets History List
function renderHistoryList() {
  const container = document.getElementById('history-grid');
  const emptyPlaceholder = document.getElementById('empty-history-placeholder');
  const countBadge = document.getElementById('history-count');

  countBadge.innerText = `${historyTickets.length}개 세트 추천됨`;

  if (historyTickets.length === 0) {
    container.classList.add('hidden');
    emptyPlaceholder.classList.remove('hidden');
    return;
  }

  emptyPlaceholder.classList.add('hidden');
  container.classList.remove('hidden');
  container.innerHTML = '';

  historyTickets.forEach((ticket, index) => {
    const ticketDiv = document.createElement('div');
    ticketDiv.className = 'ticket-item';
    ticketDiv.style.animationDelay = `${index * 0.05}s`;

    // Mode specific display tag
    const numbersHTML = ticket.numbers.map(n => `
      <div class="small-ball ${getBallColorClass(n)}">${n}</div>
    `).join('');

    // Check if this ticket is in favorites
    const isPinned = savedFavorites.some(f => JSON.stringify(f.numbers) === JSON.stringify(ticket.numbers));

    ticketDiv.innerHTML = `
      <div class="ticket-left-info">
        <span class="ticket-num-label">추천 #${historyTickets.length - index}</span>
        <span class="ticket-mode-tag">${ticket.mode} | ${ticket.timestamp}</span>
      </div>
      <div class="ticket-balls-wrap">
        ${numbersHTML}
        <div style="font-weight: 600; color: #6b7280; padding: 0 4px;">+</div>
        <div class="small-ball ${getBallColorClass(ticket.bonus)}">${ticket.bonus}</div>
      </div>
      <div class="ticket-right-actions">
        <button class="btn-ticket-action fav ${isPinned ? 'active' : ''}" title="보관함 저장">
          <i data-lucide="star"></i>
        </button>
        <button class="btn-ticket-action del" title="삭제">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;

    // Star/Favorite click
    ticketDiv.querySelector('.fav').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(ticket);
    });

    // Delete item click
    ticketDiv.querySelector('.del').addEventListener('click', (e) => {
      e.stopPropagation();
      deleteHistoryItem(ticket.id);
    });

    container.appendChild(ticketDiv);
  });

  lucide.createIcons();
}

// Toggle Favorite Item
function toggleFavorite(ticket) {
  const index = savedFavorites.findIndex(f => JSON.stringify(f.numbers) === JSON.stringify(ticket.numbers));
  if (index === -1) {
    savedFavorites.push({
      numbers: ticket.numbers,
      bonus: ticket.bonus,
      mode: ticket.mode,
      timestamp: new Date().toLocaleDateString()
    });
    sounds.playSuccess();
  } else {
    savedFavorites.splice(index, 1);
  }
  saveFavorites();
  renderHistoryList(); // updates visual star state
}

// Delete Specific History Ticket
function deleteHistoryItem(id) {
  historyTickets = historyTickets.filter(t => t.id !== id);
  saveHistory();
}

// Draw Horoscope Detail and update Fortune Scale Visual
function updateZodiacFortune() {
  const birthVal = document.getElementById('birth-date').value;
  const zodiacVal = document.getElementById('zodiac-sign').value;
  const todayStr = new Date().toISOString().split('T')[0];
  
  const seedString = `${birthVal}_${zodiacVal}_${todayStr}`;
  const rng = new SeededRandom(seedString);
  
  // Deterministic random calculations based on user input + day
  const fortuneScore = rng.nextInt(65, 100);
  
  const scoreVal = document.getElementById('fortune-score-val');
  const barFill = document.getElementById('fortune-bar');
  const descEl = document.getElementById('fortune-desc');

  scoreVal.innerText = `${fortuneScore}%`;
  barFill.style.width = `${fortuneScore}%`;

  const fortuneDescriptions = [
    "재물운의 흐름이 다소 침체되어 수동 필터 조율을 통한 번호 안배가 안전한 시기입니다.",
    "기초 재물운이 안정적입니다. 기본 무작위 추출을 활용해 예기치 못한 당첨 운을 노려보세요.",
    "금전의 기운이 상승 기류를 타고 있습니다. 본인의 길몽 연상 수치와 섞어 조합해 보세요.",
    "재물 기운이 최고조에 달한 날입니다. 오늘만큼은 본인의 특별한 운세 번호가 뜻밖의 행운을 가져올 수 있습니다!"
  ];

  let descIdx = 0;
  if (fortuneScore < 75) descIdx = 0;
  else if (fortuneScore < 85) descIdx = 1;
  else if (fortuneScore < 95) descIdx = 2;
  else descIdx = 3;

  descEl.innerText = fortuneDescriptions[descIdx];
}

// Initialize Custom Selection 1-45 Grid
function buildCustomSelectionGrid() {
  const grid = document.getElementById('custom-lotto-grid');
  grid.innerHTML = '';

  for (let i = 1; i <= 45; i++) {
    const btn = document.createElement('button');
    btn.className = 'btn-grid-num';
    btn.innerText = i;
    btn.dataset.num = i;

    btn.addEventListener('click', () => {
      handleCustomNumClick(i, btn);
    });

    grid.appendChild(btn);
  }
}

// Cycle Custom Number Click States: None -> Fixed -> Excluded -> None
function handleCustomNumClick(num, buttonElement) {
  if (customFixed.has(num)) {
    // Transition Fixed -> Excluded
    customFixed.delete(num);
    customExcluded.add(num);
    buttonElement.className = 'btn-grid-num state-excluded';
    sounds.playPop(0.7);
  } else if (customExcluded.has(num)) {
    // Transition Excluded -> None
    customExcluded.delete(num);
    buttonElement.className = 'btn-grid-num';
    sounds.playPop(0.9);
  } else {
    // Transition None -> Fixed (Limit to 5 max)
    if (customFixed.size >= 5) {
      // Alert user
      alert('고정수는 최대 5개까지 지정할 수 있습니다.');
      return;
    }
    customFixed.add(num);
    buttonElement.className = 'btn-grid-num state-fixed';
    sounds.playPop(1.2);
  }

  updateCustomSelectionsUI();
}

// Update text summaries for Custom fixed/excluded lists
function updateCustomSelectionsUI() {
  const fixedListEl = document.getElementById('custom-fixed-list');
  const excludedListEl = document.getElementById('custom-excluded-list');

  if (customFixed.size === 0) {
    fixedListEl.innerText = '선택 없음';
  } else {
    fixedListEl.innerText = Array.from(customFixed).sort((a,b)=>a-b).join(', ');
  }

  if (customExcluded.size === 0) {
    excludedListEl.innerText = '선택 없음';
  } else {
    excludedListEl.innerText = Array.from(customExcluded).sort((a,b)=>a-b).join(', ');
  }
}

// Search Dream Keywords
function handleDreamSearch() {
  const inputEl = document.getElementById('input-dream-keyword');
  const keyword = inputEl.value.trim();
  
  if (!keyword) return;

  const resultCard = document.getElementById('dream-match-result');
  const summaryEl = document.getElementById('dream-match-summary');
  const numbersListEl = document.getElementById('dream-match-numbers-list');

  // Search keyword in local dictionary
  let matchedNums = null;
  
  // Try exact match first
  if (DREAM_DICTIONARY[keyword]) {
    matchedNums = DREAM_DICTIONARY[keyword];
  } else {
    // Partial substring match
    const keys = Object.keys(DREAM_DICTIONARY);
    const matchedKey = keys.find(k => keyword.includes(k) || k.includes(keyword));
    if (matchedKey) {
      matchedNums = DREAM_DICTIONARY[matchedKey];
    }
  }

  if (matchedNums) {
    activeDreamNumbers = matchedNums;
    summaryEl.innerText = `"${keyword}" 꿈과 어울리는 추천 번호를 찾았습니다!`;
    numbersListEl.innerHTML = matchedNums.map(n => `
      <div class="small-ball ${getBallColorClass(n)}">${n}</div>
    `).join('');
    resultCard.classList.remove('hidden');
    sounds.playSuccess();
  } else {
    // Create random 3-4 matches for unknown keywords for fun/entertainment
    const rng = new SeededRandom(keyword);
    const tempNums = [];
    while (tempNums.length < 4) {
      const val = rng.nextInt(1, 45);
      if (!tempNums.includes(val)) tempNums.push(val);
    }
    tempNums.sort((a, b) => a - b);
    activeDreamNumbers = tempNums;

    summaryEl.innerText = `"${keyword}" 꿈의 특별 해몽 점수 기준 분석 결과입니다:`;
    numbersListEl.innerHTML = tempNums.map(n => `
      <div class="small-ball ${getBallColorClass(n)}">${n}</div>
    `).join('');
    resultCard.classList.remove('hidden');
    sounds.playSuccess();
  }
}

// Favorite List Dialog Render
function renderFavoritesList() {
  const listEl = document.getElementById('favorites-list');
  if (savedFavorites.length === 0) {
    listEl.innerHTML = `
      <div style="text-align: center; color: #6b7280; padding: 40px 10px;">
        <i data-lucide="star" style="width: 32px; height: 32px; margin-bottom: 8px;"></i>
        <p>저장된 번호 세트가 없습니다.</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  listEl.innerHTML = '';
  savedFavorites.forEach((fav, index) => {
    const favItem = document.createElement('div');
    favItem.className = 'fav-item';
    
    const ballsHTML = fav.numbers.map(n => `
      <div class="small-ball ${getBallColorClass(n)}" style="width: 26px; height: 26px; font-size: 0.75rem;">${n}</div>
    `).join('');

    favItem.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 2px;">
        <span style="font-size: 0.7rem; color: var(--text-muted);">${fav.mode} | ${fav.timestamp}</span>
        <div class="fav-balls">
          ${ballsHTML}
          <div style="color: #6b7280; font-size: 0.8rem;">+</div>
          <div class="small-ball ${getBallColorClass(fav.bonus)}" style="width: 26px; height: 26px; font-size: 0.75rem;">${fav.bonus}</div>
        </div>
      </div>
      <button class="btn-fav-delete" title="삭제"><i data-lucide="trash-2" style="width: 18px; height: 18px;"></i></button>
    `;

    favItem.querySelector('.btn-fav-delete').addEventListener('click', () => {
      savedFavorites.splice(index, 1);
      saveFavorites();
      renderHistoryList(); // updates visual star flags
    });

    listEl.appendChild(favItem);
  });
  
  lucide.createIcons();
}

// Toggle Sound preference
function handleSoundToggle() {
  const isEnabled = sounds.toggle();
  localStorage.setItem('lotto_sound_enabled', isEnabled);
  updateSoundButtonUI();
}

function updateSoundButtonUI() {
  const btn = document.getElementById('btn-toggle-sound');
  const icon = btn.querySelector('i');
  if (sounds.enabled) {
    btn.title = "효과음 켜짐";
    icon.setAttribute('data-lucide', 'volume-2');
    btn.style.color = 'var(--secondary-accent)';
  } else {
    btn.title = "효과음 꺼짐";
    icon.setAttribute('data-lucide', 'volume-x');
    btn.style.color = 'var(--text-muted)';
  }
  lucide.createIcons();
}

// Open Mock Winning simulation modal
function openMockDrawSimulator() {
  if (historyTickets.length === 0) {
    alert('비교할 추천 번호 내역이 없습니다. 먼저 번호를 추출해 주세요!');
    return;
  }
  
  const modal = document.getElementById('mock-draw-modal');
  modal.classList.remove('hidden');

  triggerMockDrawSimulation();
}

// Run the simulation matching history tickets to target drawn win numbers
function triggerMockDrawSimulation() {
  // 1. Generate Winning set (100% random)
  const pool = Array.from({ length: 45 }, (_, i) => i + 1);
  const winNumbers = [];
  while (winNumbers.length < 6) {
    const idx = Math.floor(Math.random() * pool.length);
    winNumbers.push(pool.splice(idx, 1)[0]);
  }
  winNumbers.sort((a, b) => a - b);
  const winBonus = pool[Math.floor(Math.random() * pool.length)];

  // Render Winning Numbers
  const winBallsRow = document.getElementById('mock-balls-row');
  winBallsRow.innerHTML = winNumbers.map(n => `
    <div class="small-ball ${getBallColorClass(n)}">${n}</div>
  `).join('') + `
    <div style="font-weight: 600; color: #6b7280; padding: 0 4px; display: flex; align-items: center;">+</div>
    <div class="small-ball ${getBallColorClass(winBonus)}">${winBonus}</div>
  `;

  // 2. Process all tickets in history
  const matchListEl = document.getElementById('mock-match-list');
  matchListEl.innerHTML = '';

  historyTickets.forEach((ticket, tIdx) => {
    // Count matches
    const matchedMain = ticket.numbers.filter(n => winNumbers.includes(n));
    const matchCount = matchedMain.length;
    const matchBonus = ticket.numbers.includes(winBonus);

    // Calculate Rank
    let rankText = '낙첨';
    let rankClass = 'rank-none';
    
    if (matchCount === 6) {
      rankText = '1등 당첨!';
      rankClass = 'rank-1';
    } else if (matchCount === 5 && matchBonus) {
      rankText = '2등 당첨!';
      rankClass = 'rank-2';
    } else if (matchCount === 5) {
      rankText = '3등 당첨!';
      rankClass = 'rank-3';
    } else if (matchCount === 4) {
      rankText = '4등 당첨!';
      rankClass = 'rank-4';
    } else if (matchCount === 3) {
      rankText = '5등 당첨!';
      rankClass = 'rank-5';
    }

    // Mini balls visual markup showing highlighted matched balls
    const miniBallsHTML = ticket.numbers.map(n => {
      const isMatched = winNumbers.includes(n);
      const isBonusMatched = n === winBonus;
      const highlightClass = isMatched ? getBallColorClass(n) : (isBonusMatched ? 'lotto-ball-gray' : '');
      return `
        <div class="mock-mini-ball ${highlightClass} ${isMatched || isBonusMatched ? 'matched' : ''}">
          ${n}
        </div>
      `;
    }).join('');

    const item = document.createElement('div');
    item.className = 'mock-match-item';
    item.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 2px;">
        <span style="font-size: 0.7rem; color: var(--text-muted);">추천 #${historyTickets.length - tIdx}</span>
        <div class="mock-match-balls">${miniBallsHTML}</div>
      </div>
      <div class="mock-match-rank ${rankClass}">${rankText} (${matchCount}개 일치${matchBonus ? ' +보너스' : ''})</div>
    `;

    matchListEl.appendChild(item);
  });

  sounds.playSuccess();
}

// Setup Event Listeners
function initializeEvents() {
  // 1. Tab buttons click handlers
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      
      // Update Active Tab Header
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Update Active Content Panel
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      document.getElementById(targetTab).classList.add('active');

      currentTab = targetTab;
      
      // If Custom Tab, build layout if empty
      if (currentTab === 'mode-custom') {
        buildCustomSelectionGrid();
        updateCustomSelectionsUI();
      }

      // If Zodiac, compute score
      if (currentTab === 'mode-zodiac') {
        updateZodiacFortune();
      }
    });
  });

  // 2. Draw Trigger Button
  document.getElementById('btn-draw').addEventListener('click', triggerLotteryDraw);

  // 3. Clear History button
  document.getElementById('btn-clear-all').addEventListener('click', () => {
    if (historyTickets.length === 0) return;
    if (confirm('모든 추천 생성 기록을 삭제하시겠습니까?')) {
      historyTickets = [];
      saveHistory();
      document.getElementById('stats-panel').classList.add('hidden');
    }
  });

  // 4. Dream Interpreter Keywords search click
  document.getElementById('btn-dream-search').addEventListener('click', handleDreamSearch);
  document.getElementById('input-dream-keyword').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleDreamSearch();
  });

  // Dream keyword tags direct click
  document.querySelectorAll('.dream-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      // extract content minus emoji
      const txt = tag.innerText.replace(/[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDD10-\uDDFF]/g, "").trim();
      document.getElementById('input-dream-keyword').value = txt;
      handleDreamSearch();
    });
  });

  // Dream Result usage trigger
  document.getElementById('btn-use-dream-nums').addEventListener('click', () => {
    // Visual cue that numbers are locked
    alert('검색된 해몽 번호가 다음 추출 세트에 고정되어 완성됩니다.');
  });

  // 5. Horoscope inputs change listeners
  document.getElementById('birth-date').addEventListener('change', updateZodiacFortune);
  document.getElementById('zodiac-sign').addEventListener('change', updateZodiacFortune);

  // 6. Custom tab resets button
  document.getElementById('btn-reset-custom').addEventListener('click', () => {
    customFixed.clear();
    customExcluded.clear();
    buildCustomSelectionGrid();
    updateCustomSelectionsUI();
  });

  // 7. Sound toggle header button
  document.getElementById('btn-toggle-sound').addEventListener('click', handleSoundToggle);

  // 8. Modals controls (Mock Simulator)
  document.getElementById('btn-mock-draw').addEventListener('click', openMockDrawSimulator);
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    document.getElementById('mock-draw-modal').classList.add('hidden');
  });
  document.getElementById('btn-close-modal-footer').addEventListener('click', () => {
    document.getElementById('mock-draw-modal').classList.add('hidden');
  });
  document.getElementById('btn-remock-draw').addEventListener('click', triggerMockDrawSimulation);

  // Modals controls (Favorites box)
  document.getElementById('btn-save-selected').addEventListener('click', () => {
    document.getElementById('favorites-modal').classList.remove('hidden');
    renderFavoritesList();
  });
  document.getElementById('btn-close-fav-modal').addEventListener('click', () => {
    document.getElementById('favorites-modal').classList.add('hidden');
  });
  document.getElementById('btn-close-fav-footer').addEventListener('click', () => {
    document.getElementById('favorites-modal').classList.add('hidden');
  });
  document.getElementById('btn-clear-favorites').addEventListener('click', () => {
    if (savedFavorites.length === 0) return;
    if (confirm('저장된 보관함 세트를 모두 비우시겠습니까?')) {
      savedFavorites = [];
      saveFavorites();
      renderHistoryList(); // updates visual star flags
    }
  });

  // Window clicks to close overlays
  window.addEventListener('click', (e) => {
    const mockModal = document.getElementById('mock-draw-modal');
    if (e.target === mockModal) {
      mockModal.classList.add('hidden');
    }
    const favModal = document.getElementById('favorites-modal');
    if (e.target === favModal) {
      favModal.classList.add('hidden');
    }
  });
}

// Initial App Entrypoint
document.addEventListener('DOMContentLoaded', () => {
  loadLocalStorage();
  initializeEvents();
  renderHistoryList();
  lucide.createIcons();
});
