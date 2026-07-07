/* ══════════════════════════════════════════
   TaskPixel — App Script
   ══════════════════════════════════════════ */
(function () {
  'use strict';

  const TOTAL_FRAMES = 192;
  const FRAME_DIR = 'frames/';

  /* ── DOM refs: Story ── */
  const loader = document.getElementById('loader');
  const loaderFill = document.getElementById('loaderBarFill');
  const loaderText = document.getElementById('loaderText');
  const canvas = document.getElementById('storyCanvas');
  const ctx = canvas.getContext('2d');
  const storySection = document.getElementById('story-section');
  const progressFill = document.getElementById('storyProgressFill');
  const parallaxEls = document.querySelectorAll('.parallax-el');
  const textOverlays = document.querySelectorAll('.story-text-overlay');

  const images = [];
  let currentFrame = -1;
  let ticking = false;

  /* ══════════════════════════════════════════
     STORY: Image Preloader
     ══════════════════════════════════════════ */
  function framePath(i) { return FRAME_DIR + String(i).padStart(5, '0') + '.webp'; }

  function preloadImages() {
    return new Promise((resolve) => {
      let loaded = 0;
      for (let i = 1; i <= TOTAL_FRAMES; i++) {
        const img = new Image();
        img.src = framePath(i);
        img.onload = img.onerror = () => {
          loaded++;
          const pct = Math.round((loaded / TOTAL_FRAMES) * 100);
          loaderFill.style.width = pct + '%';
          loaderText.textContent = 'Loading frames... ' + pct + '%';
          if (loaded === TOTAL_FRAMES) resolve();
        };
        images[i - 1] = img;
      }
    });
  }

  /* ══════════════════════════════════════════
     STORY: Canvas Renderer
     ══════════════════════════════════════════ */
  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    drawFrame(currentFrame < 0 ? 0 : currentFrame);
  }

  function drawFrame(index) {
    if (index < 0 || index >= TOTAL_FRAMES) return;
    const img = images[index];
    if (!img || !img.complete) return;
    const cw = canvas.width, ch = canvas.height;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    currentFrame = index;
  }

  /* ══════════════════════════════════════════
     STORY: Scroll Engine
     ══════════════════════════════════════════ */
  function getScrollProgress() {
    const rect = storySection.getBoundingClientRect();
    const sectionH = storySection.offsetHeight - window.innerHeight;
    return Math.max(0, Math.min(1, -rect.top / sectionH));
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateStory(); ticking = false; });
  }

  function updateStory() {
    const progress = getScrollProgress();
    const fi = Math.min(TOTAL_FRAMES - 1, Math.floor(progress * TOTAL_FRAMES));
    if (fi !== currentFrame) drawFrame(fi);
    progressFill.style.height = (progress * 100) + '%';

    textOverlays.forEach((el) => {
      const s = parseFloat(el.dataset.start), e = parseFloat(el.dataset.end);
      const fi2 = s + 0.06, fo = e - 0.06;
      let op = 0, ty = 30;
      if (progress >= s && progress <= e) {
        if (progress < fi2) { const t = (progress - s) / 0.06; op = t; ty = 30 * (1 - t); }
        else if (progress > fo) { const t = (progress - fo) / 0.06; op = 1 - t; ty = -20 * t; }
        else { op = 1; ty = 0; }
      }
      el.style.opacity = op;
      el.style.transform = el.id === 'storyText4'
        ? `translate(-50%, -50%) translateY(${ty}px)`
        : `translateY(${ty}px)`;
    });

    parallaxEls.forEach((el) => {
      const speed = parseFloat(el.dataset.speed);
      el.style.transform = `translateY(${-progress * 200 * speed}px)`;
      el.style.opacity = (progress > 0.05 && progress < 0.95) ? 0.35 : 0;
    });
  }

  /* ══════════════════════════════════════════
     TODO APP: State & Data
     ══════════════════════════════════════════ */
  const STORAGE_KEY = 'taskpixel_tasks';
  let tasks = loadTasks();
  let activeFilter = 'all';
  let searchQuery = '';

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : getDefaultTasks();
    } catch { return getDefaultTasks(); }
  }
  function saveTasks() { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
  function getDefaultTasks() {
    return [
      { id: 1, text: 'Plan weekend trip itinerary', category: 'personal', priority: 'medium', completed: false, dueDate: '' },
      { id: 2, text: 'Finish quarterly report', category: 'work', priority: 'high', completed: false, dueDate: '' },
      { id: 3, text: 'Buy groceries for dinner', category: 'personal', priority: 'low', completed: true, dueDate: '' },
      { id: 4, text: 'Reply to client emails', category: 'urgent', priority: 'high', completed: false, dueDate: '' },
    ];
  }
  let nextId = tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;

  /* ══════════════════════════════════════════
     TODO APP: Render
     ══════════════════════════════════════════ */
  function renderTasks() {
    const list = document.getElementById('taskList');
    const empty = document.getElementById('emptyState');
    let filtered = tasks;

    if (activeFilter === 'active') filtered = filtered.filter(t => !t.completed);
    if (activeFilter === 'completed') filtered = filtered.filter(t => t.completed);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(t => t.text.toLowerCase().includes(q));
    }

    list.innerHTML = '';
    if (filtered.length === 0) {
      empty.style.display = 'block';
    } else {
      empty.style.display = 'none';
      filtered.forEach((task, i) => {
        const card = document.createElement('div');
        card.className = 'task-card' + (task.completed ? ' completed' : '');
        card.style.animationDelay = (i * 0.04) + 's';

        const catLabels = { personal: 'Personal', work: 'Work', urgent: 'Urgent' };
        const dueFmt = task.dueDate ? formatDate(task.dueDate) : '';

        card.innerHTML = `
          <div class="task-checkbox" data-id="${task.id}">
            <svg class="check-svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </div>
          <div class="task-content">
            <div class="task-text">${escapeHtml(task.text)}</div>
            <div class="task-meta">
              <span class="task-tag cat-${task.category}">${catLabels[task.category] || task.category}</span>
              <span class="priority-badge p-${task.priority}">${task.priority}</span>
              ${dueFmt ? `<span class="task-due">📅 ${dueFmt}</span>` : ''}
            </div>
          </div>
          <div class="task-actions">
            <button class="task-action-btn timer-attach" data-id="${task.id}" title="Set timer">⏱</button>
            <button class="task-action-btn" data-id="${task.id}" title="Delete">✕</button>
          </div>
        `;
        list.appendChild(card);
      });
      bindTaskEvents(list);
    }

    updateSummary();
    saveTasks();
  }

  function bindTaskEvents(list) {
    list.querySelectorAll('.task-checkbox').forEach(cb => {
      cb.addEventListener('click', () => {
        const t = tasks.find(t => t.id === +cb.dataset.id);
        if (t) { t.completed = !t.completed; renderTasks(); }
      });
    });
    list.querySelectorAll('.task-action-btn:not(.timer-attach)').forEach(btn => {
      btn.addEventListener('click', () => {
        tasks = tasks.filter(t => t.id !== +btn.dataset.id);
        renderTasks();
      });
    });
    list.querySelectorAll('.timer-attach').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = tasks.find(t => t.id === +btn.dataset.id);
        if (t) {
          document.getElementById('timerLabel').textContent = t.text.slice(0, 20);
          resetTimer();
          document.getElementById('timerCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });
  }

  function formatDate(d) {
    const dt = new Date(d + 'T00:00:00');
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  /* ══════════════════════════════════════════
     TODO APP: Summary
     ══════════════════════════════════════════ */
  function updateSummary() {
    const total = tasks.length;
    const done = tasks.filter(t => t.completed).length;
    const remaining = total - done;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);

    document.getElementById('statCompleted').textContent = done;
    document.getElementById('statRemaining').textContent = remaining;
    document.getElementById('statTotal').textContent = total;
    document.getElementById('summaryPct').textContent = pct + '%';

    const circ = 2 * Math.PI * 52;
    document.getElementById('summaryFill').style.strokeDashoffset = circ - (circ * pct / 100);

    const msg = document.getElementById('summaryMessage');
    if (total === 0) msg.textContent = 'Add some tasks to get started!';
    else if (pct === 100) msg.textContent = 'All tasks done! Amazing work! 🎉';
    else if (pct >= 75) msg.textContent = `Almost there! ${remaining} left to go! 💪`;
    else if (pct >= 50) msg.textContent = `Halfway done! Keep it up! ✨`;
    else if (done > 0) msg.textContent = `Great start! ${done} task${done>1?'s':''} completed!`;
    else msg.textContent = 'Let\'s get productive today!';
  }

  /* ══════════════════════════════════════════
     TIMER — Flexible Duration
     ══════════════════════════════════════════ */
  let timerInterval = null;
  let timerRunning = false;
  let timerSeconds = 25 * 60;
  let timerTotal = 25 * 60;
  let selectedPreset = 25; // minutes
  const POMODORO_WORK = 25 * 60;
  const POMODORO_BREAK = 5 * 60;
  let isBreak = false;

  function initTimer() {
    // Draw tick marks
    const ticksG = document.getElementById('timerTicks');
    for (let i = 0; i < 60; i++) {
      const angle = (i * 6) * Math.PI / 180;
      const len = i % 5 === 0 ? 10 : 5;
      const r1 = 88 - len - 4, r2 = 88 - 4;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 100 + r1 * Math.sin(angle));
      line.setAttribute('y1', 100 - r1 * Math.cos(angle));
      line.setAttribute('x2', 100 + r2 * Math.sin(angle));
      line.setAttribute('y2', 100 - r2 * Math.cos(angle));
      if (i % 5 === 0) { line.style.strokeWidth = '2'; line.style.stroke = '#8B5A3C'; }
      ticksG.appendChild(line);
    }

    // Preset chips
    document.getElementById('timerPresets').addEventListener('click', (e) => {
      const chip = e.target.closest('.preset-chip');
      if (!chip) return;
      document.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');

      const val = chip.dataset.minutes;
      const customWrap = document.getElementById('timerCustomWrap');

      if (val === 'custom') {
        customWrap.style.display = 'flex';
      } else {
        customWrap.style.display = 'none';
        selectedPreset = parseInt(val);
        setTimerDuration(selectedPreset);
      }
    });

    // Custom set button
    document.getElementById('timerCustomSet').addEventListener('click', () => {
      const input = document.getElementById('timerCustomInput');
      const mins = Math.max(1, Math.min(180, parseInt(input.value) || 10));
      input.value = mins;
      selectedPreset = mins;
      setTimerDuration(mins);
    });

    document.getElementById('timerStartBtn').addEventListener('click', toggleTimer);
    document.getElementById('timerResetBtn').addEventListener('click', resetTimer);
    document.getElementById('pomodoroToggle').addEventListener('change', () => {
      const pomo = document.getElementById('pomodoroToggle').checked;
      if (pomo) {
        // Auto-select 25m chip for pomodoro
        document.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
        document.querySelector('.preset-chip[data-minutes="25"]').classList.add('active');
        document.getElementById('timerCustomWrap').style.display = 'none';
        selectedPreset = 25;
      }
      resetTimer();
    });

    updateTimerDisplay();
  }

  function setTimerDuration(mins) {
    clearInterval(timerInterval);
    timerRunning = false;
    isBreak = false;
    timerTotal = mins * 60;
    timerSeconds = timerTotal;
    document.getElementById('timerStartBtn').textContent = 'Start';
    document.getElementById('timerLabel').textContent = 'Focus';
    updateTimerDisplay();
  }

  function toggleTimer() {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerRunning = false;
      document.getElementById('timerStartBtn').textContent = 'Start';
    } else {
      timerRunning = true;
      document.getElementById('timerStartBtn').textContent = 'Pause';
      timerInterval = setInterval(() => {
        timerSeconds--;
        if (timerSeconds <= 0) {
          clearInterval(timerInterval);
          timerRunning = false;
          document.getElementById('timerStartBtn').textContent = 'Start';
          if (document.getElementById('pomodoroToggle').checked) {
            isBreak = !isBreak;
            timerTotal = isBreak ? POMODORO_BREAK : (selectedPreset * 60);
            timerSeconds = timerTotal;
            document.getElementById('timerLabel').textContent = isBreak ? 'Break!' : 'Focus';
          } else {
            timerSeconds = 0;
          }
        }
        updateTimerDisplay();
      }, 1000);
    }
  }

  function resetTimer() {
    clearInterval(timerInterval);
    timerRunning = false;
    isBreak = false;
    timerTotal = selectedPreset * 60;
    timerSeconds = timerTotal;
    document.getElementById('timerStartBtn').textContent = 'Start';
    document.getElementById('timerLabel').textContent = 'Focus';
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    document.getElementById('timerDisplay').textContent =
      String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');

    const circ = 2 * Math.PI * 88;
    const elapsed = timerTotal - timerSeconds;
    const offset = circ * (elapsed / timerTotal);
    document.getElementById('timerFill').style.strokeDashoffset = circ - offset;
  }

  /* ══════════════════════════════════════════
     INIT
     ══════════════════════════════════════════ */
  async function init() {
    // Load story frames
    await preloadImages();
    loader.classList.add('hidden');

    // Canvas
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Date header
    document.getElementById('appDate').textContent =
      new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    // Task form
    document.getElementById('addTaskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('taskInput');
      const text = input.value.trim();
      if (!text) return;
      tasks.unshift({
        id: nextId++,
        text,
        category: document.getElementById('taskCategory').value,
        priority: document.getElementById('taskPriority').value,
        completed: false,
        dueDate: document.getElementById('taskDueDate').value,
      });
      input.value = '';
      document.getElementById('taskDueDate').value = '';
      renderTasks();
    });

    // Filters
    document.getElementById('filterPills').addEventListener('click', (e) => {
      if (!e.target.classList.contains('filter-pill')) return;
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      activeFilter = e.target.dataset.filter;
      renderTasks();
    });

    // Search
    document.getElementById('searchInput').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderTasks();
    });

    // Timer
    initTimer();

    // Initial render
    renderTasks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
