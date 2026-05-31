/* ============================================================
   CALCULUS — Premium Calculator Script
   Sections:
   1.  State Management
   2.  DOM References
   3.  Display Rendering
   4.  Calculator Logic
   5.  Keyboard Support
   6.  History System
   7.  Local Storage
   8.  Theme Management
   9.  Toast System
   10. Copy Feature
   11. Particle Background
   12. Init
   ============================================================ */

/* ─── 1. State Management ───────────────────────────────── */
const state = {
  currentExpression: '',  // What user is building
  operator: null,         // Pending operator
  operand1: null,         // First number
  isResult: false,        // Just showed a result
  lastResult: null,       // Last calculated result
  history: [],
  counter: 0,
};

/* ─── 2. DOM References ─────────────────────────────────── */
const expressionLine  = document.getElementById('expressionLine');
const previewLine     = document.getElementById('previewLine');
const resultLine      = document.getElementById('resultLine');
const historyList     = document.getElementById('historyList');
const historyEmpty    = document.getElementById('historyEmpty');
const clearHistoryBtn = document.getElementById('clearHistory');
const counterVal      = document.getElementById('counterVal');
const themeToggle     = document.getElementById('themeToggle');
const copyBtn         = document.getElementById('copyBtn');
const toastContainer  = document.getElementById('toastContainer');
const displaySection  = document.querySelector('.display-section');

/* ─── 3. Display Rendering ──────────────────────────────── */
function updateDisplay(expr, preview = '', result = '') {
  // Main expression
  expressionLine.textContent = expr || '0';
  const len = (expr || '0').length;
  expressionLine.classList.toggle('shrink', len > 14);

  // Live preview
  if (preview && preview !== expr) {
    previewLine.textContent = '= ' + formatNumber(preview);
    previewLine.classList.add('active');
  } else {
    previewLine.textContent = '';
    previewLine.classList.remove('active');
  }

  // Final result (animate in)
  if (result !== null && result !== '') {
    resultLine.textContent = formatNumber(result);
    requestAnimationFrame(() => resultLine.classList.add('visible'));
  } else {
    resultLine.classList.remove('visible');
    resultLine.textContent = '';
  }
}

function formatNumber(val) {
  if (val === null || val === undefined) return '';
  const n = parseFloat(val);
  if (isNaN(n)) return val;
  // Limit decimal places to avoid floating point nightmares
  const formatted = parseFloat(n.toPrecision(12));
  return formatted.toString();
}

function showError(msg) {
  expressionLine.textContent = msg;
  previewLine.textContent = '';
  resultLine.classList.remove('visible');
  displaySection.classList.add('error');
  setTimeout(() => displaySection.classList.remove('error'), 500);
}

/* ─── 4. Calculator Logic ───────────────────────────────── */

// Internal expression evaluator (safe — no eval)
function calculate(a, op, b) {
  const numA = parseFloat(a);
  const numB = parseFloat(b);
  if (isNaN(numA) || isNaN(numB)) return null;

  switch (op) {
    case '+':  return numA + numB;
    case '−':  return numA - numB;
    case '×':  return numA * numB;
    case '÷':
      if (numB === 0) return 'DIV_ZERO';
      return numA / numB;
    default: return null;
  }
}

function getLivePreview() {
  if (!state.operator || state.operand1 === null || state.currentExpression === '') return '';
  const result = calculate(state.operand1, state.operator, state.currentExpression);
  if (result === null || result === 'DIV_ZERO') return '';
  return result;
}

function handleNumber(value) {
  if (state.isResult) {
    // Start fresh after a result
    state.currentExpression = value;
    state.operand1 = null;
    state.operator = null;
    state.isResult = false;
  } else {
    if (state.currentExpression.length >= 16) return; // Limit input
    state.currentExpression += value;
  }
  refreshDisplay();
}

function handleDecimal() {
  if (state.isResult) {
    state.currentExpression = '0.';
    state.operand1 = null;
    state.operator = null;
    state.isResult = false;
  } else if (state.currentExpression === '') {
    state.currentExpression = '0.';
  } else if (!state.currentExpression.includes('.')) {
    state.currentExpression += '.';
  }
  refreshDisplay();
}

function handleOperator(op) {
  // If we have an expression and a pending operator, chain
  if (state.operator && state.currentExpression !== '' && state.operand1 !== null) {
    const result = calculate(state.operand1, state.operator, state.currentExpression);
    if (result === 'DIV_ZERO') { showError('Cannot divide by zero'); return; }
    if (result === null) { showError('Invalid Expression'); return; }
    state.operand1 = result;
    state.currentExpression = '';
  } else if (state.currentExpression !== '') {
    state.operand1 = parseFloat(state.currentExpression);
    state.currentExpression = '';
  } else if (state.isResult && state.lastResult !== null) {
    state.operand1 = state.lastResult;
  }

  state.operator = op;
  state.isResult = false;

  // Highlight active operator button
  document.querySelectorAll('.btn-op').forEach(b => {
    b.classList.toggle('active-op', b.dataset.value === op);
  });

  refreshDisplay();
}

function handleEquals() {
  if (!state.operator || state.operand1 === null) {
    // If just a number, just show it as result
    if (state.currentExpression !== '') {
      const n = parseFloat(state.currentExpression);
      if (!isNaN(n)) {
        state.lastResult = n;
        updateDisplay(state.currentExpression, '', n);
        state.isResult = true;
      }
    }
    return;
  }

  if (state.currentExpression === '') return;

  const a = state.operand1;
  const b = parseFloat(state.currentExpression);
  const result = calculate(a, state.operator, b);

  if (result === 'DIV_ZERO') { showError('Cannot divide by zero'); return; }
  if (result === null) { showError('Invalid Expression'); return; }

  // Build expression string for history
  const exprStr = `${formatNumber(a)} ${state.operator} ${formatNumber(b)}`;

  // Remove active-op from operator buttons
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));

  // Save to history
  addHistory(exprStr, result);

  // Increment counter
  state.counter++;
  counterVal.textContent = state.counter;
  saveToStorage();

  state.lastResult = result;
  state.isResult = true;
  state.operand1 = null;
  state.operator = null;

  // Show big result in display
  expressionLine.textContent = exprStr;
  expressionLine.classList.toggle('shrink', exprStr.length > 14);
  previewLine.textContent = '';
  previewLine.classList.remove('active');
  resultLine.textContent = formatNumber(result);
  requestAnimationFrame(() => resultLine.classList.add('visible'));
}

function handleClear() {
  state.currentExpression = '';
  state.operator = null;
  state.operand1 = null;
  state.isResult = false;
  document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));
  updateDisplay('0');
}

function handleBackspace() {
  if (state.isResult) { handleClear(); return; }
  state.currentExpression = state.currentExpression.slice(0, -1);
  refreshDisplay();
}

function handlePercent() {
  if (state.currentExpression === '') return;
  const n = parseFloat(state.currentExpression);
  if (isNaN(n)) return;
  const pct = n / 100;
  state.currentExpression = pct.toString();
  refreshDisplay();
}

function handleToggleSign() {
  if (state.currentExpression === '' || state.currentExpression === '0') return;
  if (state.currentExpression.startsWith('-')) {
    state.currentExpression = state.currentExpression.slice(1);
  } else {
    state.currentExpression = '-' + state.currentExpression;
  }
  refreshDisplay();
}

function handleSquare() {
  const src = state.isResult && state.lastResult !== null
    ? state.lastResult
    : parseFloat(state.currentExpression);
  if (isNaN(src)) return;
  const result = src * src;
  const exprStr = `(${formatNumber(src)})²`;
  addHistory(exprStr, result);
  state.counter++;
  counterVal.textContent = state.counter;
  saveToStorage();
  state.lastResult = result;
  state.currentExpression = result.toString();
  state.isResult = true;
  expressionLine.textContent = exprStr;
  expressionLine.classList.toggle('shrink', exprStr.length > 14);
  previewLine.textContent = '';
  resultLine.textContent = formatNumber(result);
  requestAnimationFrame(() => resultLine.classList.add('visible'));
}

function handleSqrt() {
  const src = state.isResult && state.lastResult !== null
    ? state.lastResult
    : parseFloat(state.currentExpression);
  if (isNaN(src)) return;
  if (src < 0) { showError('Invalid: √ of negative'); return; }
  const result = Math.sqrt(src);
  const exprStr = `√(${formatNumber(src)})`;
  addHistory(exprStr, result);
  state.counter++;
  counterVal.textContent = state.counter;
  saveToStorage();
  state.lastResult = result;
  state.currentExpression = result.toString();
  state.isResult = true;
  expressionLine.textContent = exprStr;
  expressionLine.classList.toggle('shrink', exprStr.length > 14);
  previewLine.textContent = '';
  resultLine.textContent = formatNumber(result);
  requestAnimationFrame(() => resultLine.classList.add('visible'));
}

function refreshDisplay() {
  const preview = getLivePreview();

  if (state.operator && state.operand1 !== null) {
    const expr = `${formatNumber(state.operand1)} ${state.operator} ${state.currentExpression}`;
    updateDisplay(expr, preview);
  } else {
    updateDisplay(state.currentExpression || '0', '');
  }
}

/* ─── 5. Button + Keyboard Support ─────────────────────── */

// Button click delegation
document.querySelector('.buttons-section').addEventListener('click', e => {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  const action = btn.dataset.action;
  const value  = btn.dataset.value;

  switch (action) {
    case 'number':      handleNumber(value);     break;
    case 'decimal':     handleDecimal();          break;
    case 'operator':    handleOperator(value);    break;
    case 'equals':      handleEquals();           break;
    case 'clear':       handleClear();            break;
    case 'backspace':   handleBackspace();        break;
    case 'percent':     handlePercent();          break;
    case 'toggle-sign': handleToggleSign();       break;
    case 'square':      handleSquare();           break;
    case 'sqrt':        handleSqrt();             break;
  }
});

// Keyboard support
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  const key = e.key;

  if (key >= '0' && key <= '9')        { handleNumber(key); highlightBtn(`[data-value="${key}"]`); }
  else if (key === '.')                 { handleDecimal();    highlightBtn('[data-action="decimal"]'); }
  else if (key === '+')                 { handleOperator('+'); }
  else if (key === '-')                 { handleOperator('−'); }
  else if (key === '*')                 { handleOperator('×'); }
  else if (key === '/')                 { e.preventDefault(); handleOperator('÷'); }
  else if (key === 'Enter' || key === '=') { handleEquals();   highlightBtn('[data-action="equals"]'); }
  else if (key === 'Backspace')         { handleBackspace();  highlightBtn('[data-action="backspace"]'); }
  else if (key === 'Delete' || key === 'Escape') { handleClear(); highlightBtn('[data-action="clear"]'); }
  else if (key === '%')                 { handlePercent();    highlightBtn('[data-action="percent"]'); }
});

function highlightBtn(selector) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  btn.classList.add('active-op');
  setTimeout(() => btn.classList.remove('active-op'), 160);
}

/* ─── 6. History System ─────────────────────────────────── */
function addHistory(expr, result) {
  const item = { expr, result: formatNumber(result), time: Date.now() };
  state.history.unshift(item);
  if (state.history.length > 50) state.history.pop();
  renderHistory();
  saveToStorage();
}

function renderHistory() {
  if (state.history.length === 0) {
    historyEmpty.style.display = 'block';
    historyList.innerHTML = '';
    historyList.appendChild(historyEmpty);
    return;
  }
  historyEmpty.style.display = 'none';
  historyList.innerHTML = '';

  state.history.forEach((item, i) => {
    const div = document.createElement('div');
    div.className = 'history-item';
    div.setAttribute('role', 'listitem');
    div.setAttribute('tabindex', '0');
    div.setAttribute('aria-label', `${item.expr} = ${item.result}. Click to reuse.`);
    div.innerHTML = `
      <span class="expr">${item.expr}</span>
      <span class="res">= ${item.result}</span>
    `;
    div.addEventListener('click', () => reuseHistory(item));
    div.addEventListener('keydown', e => { if (e.key === 'Enter') reuseHistory(item); });
    historyList.appendChild(div);
  });
}

function reuseHistory(item) {
  state.currentExpression = item.result.replace(/,/g, '');
  state.operator = null;
  state.operand1 = null;
  state.isResult = false;
  refreshDisplay();
  showToast('✦', `Loaded: ${item.result}`);
}

clearHistoryBtn.addEventListener('click', () => {
  state.history = [];
  renderHistory();
  saveToStorage();
  showToast('🗑', 'History Cleared');
});

/* ─── 7. Local Storage ──────────────────────────────────── */
function saveToStorage() {
  try {
    localStorage.setItem('calc_history', JSON.stringify(state.history));
    localStorage.setItem('calc_counter', state.counter.toString());
    if (state.lastResult !== null) {
      localStorage.setItem('calc_last_result', state.lastResult.toString());
    }
  } catch (_) {}
}

function loadFromStorage() {
  try {
    const hist = localStorage.getItem('calc_history');
    if (hist) state.history = JSON.parse(hist);

    const cnt = localStorage.getItem('calc_counter');
    if (cnt) state.counter = parseInt(cnt, 10) || 0;
    counterVal.textContent = state.counter;

    const last = localStorage.getItem('calc_last_result');
    if (last) {
      state.lastResult = parseFloat(last);
      state.currentExpression = last;
      state.isResult = true;
      updateDisplay(last, '', last);
    }

    renderHistory();
  } catch (_) {}
}

/* ─── 8. Theme Management ───────────────────────────────── */
function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('calc_theme', theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  setTheme(next);
  showToast('🎨', next === 'light' ? 'Light Mode' : 'Dark Mode');
}

themeToggle.addEventListener('click', toggleTheme);

function loadTheme() {
  const saved = localStorage.getItem('calc_theme') || 'dark';
  setTheme(saved);
}

/* ─── 9. Toast System ───────────────────────────────────── */
function showToast(icon, message, duration = 2200) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${message}</span>`;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('hide');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, duration);
}

/* ─── 10. Copy Feature ──────────────────────────────────── */
copyBtn.addEventListener('click', () => {
  const toCopy = resultLine.textContent || expressionLine.textContent || '0';
  if (!toCopy || toCopy === '0') return;
  navigator.clipboard.writeText(toCopy).then(() => {
    showToast('📋', 'Copied Successfully');
  }).catch(() => {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = toCopy;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('📋', 'Copied Successfully');
  });
});

/* ─── 11. Particle Background ───────────────────────────── */
(function initParticles() {
  const canvas = document.getElementById('particles-canvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  window.addEventListener('resize', resize);
  resize();

  function createParticle() {
    return {
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.5 + 0.3,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      alpha: Math.random() * 0.5 + 0.1,
    };
  }

  for (let i = 0; i < 80; i++) particles.push(createParticle());

  let frame;
  function loop() {
    ctx.clearRect(0, 0, W, H);
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const color = isDark ? '150, 200, 255' : '59, 130, 246';

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${color}, ${p.alpha})`;
      ctx.fill();
    });

    frame = requestAnimationFrame(loop);
  }

  loop();

  // Pause when not visible for performance
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(frame);
    else loop();
  });
})();

/* ─── 12. Init ──────────────────────────────────────────── */
function init() {
  loadTheme();
  loadFromStorage();

  // If no saved state, show 0
  if (!state.currentExpression) {
    updateDisplay('0');
  }
}

init();
