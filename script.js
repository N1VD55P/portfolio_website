// Retro Web Audio SFX Engine
let sfxEnabled = true;
let audioCtx = null;

function ensureAudio() {
    if (!audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function playTone(freq, duration = 0.06, type = 'square', volume = 0.05) {
    if (!sfxEnabled) return;
    ensureAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

const sfx = {
    click: () => playTone(620, 0.04, 'square', 0.035),
    open: () => {
        playTone(440, 0.05, 'square', 0.04);
        setTimeout(() => playTone(660, 0.06, 'square', 0.04), 45);
    },
    close: () => {
        playTone(520, 0.05, 'square', 0.035);
        setTimeout(() => playTone(320, 0.06, 'square', 0.035), 45);
    },
    boot: () => {
        playTone(330, 0.08, 'triangle', 0.05);
        setTimeout(() => playTone(440, 0.08, 'triangle', 0.05), 80);
        setTimeout(() => playTone(660, 0.14, 'triangle', 0.05), 160);
    },
    send: () => {
        playTone(523, 0.07, 'square', 0.04);
        setTimeout(() => playTone(784, 0.12, 'square', 0.04), 70);
    }
};

const sfxToggle = document.getElementById('sfx-toggle');
if (sfxToggle) {
    sfxToggle.addEventListener('click', () => {
        sfxEnabled = !sfxEnabled;
        sfxToggle.textContent = sfxEnabled ? 'SFX: ON' : 'SFX: OFF';
        sfxToggle.setAttribute('aria-pressed', String(sfxEnabled));
        if (sfxEnabled) sfx.click();
    });
}

// Boot Screen
const bootScreen = document.getElementById('boot-screen');
const skipBootBtn = document.getElementById('skip-boot');

function hideBoot() {
    if (!bootScreen.classList.contains('is-hidden')) {
        bootScreen.classList.add('is-hidden');
        sfx.boot();
    }
}

const bootTimer = setTimeout(hideBoot, 2200);

function dismissBoot() {
    clearTimeout(bootTimer);
    hideBoot();
}

skipBootBtn.addEventListener('click', dismissBoot);
bootScreen.addEventListener('click', dismissBoot);
window.addEventListener('keydown', () => {
    if (!bootScreen.classList.contains('is-hidden')) {
        dismissBoot();
    }
});

// Window Manager
const windows = Array.from(document.querySelectorAll('.window'));
const taskbarTabs = document.getElementById('taskbar-tabs');
const startBtn = document.getElementById('start-btn');
const startMenu = document.getElementById('start-menu');

let zCounter = 20;

function focusWindow(win) {
    windows.forEach((w) => w.classList.remove('is-active'));
    win.classList.add('is-active');
    win.style.zIndex = ++zCounter;
    renderTaskbar();
}

function openWindow(id) {
    const win = document.getElementById(`win-${id}`);
    if (!win) return;
    win.classList.add('is-open');
    win.classList.remove('is-minimized');
    focusWindow(win);
    startMenu.hidden = true;
    sfx.open();
}

function renderTaskbar() {
    taskbarTabs.innerHTML = '';
    windows.forEach((win) => {
        if (!win.classList.contains('is-open')) return;
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'task-tab';
        if (win.classList.contains('is-active') && !win.classList.contains('is-minimized')) {
            tab.classList.add('is-active');
        }
        tab.textContent = win.querySelector('.window-title').textContent;
        tab.addEventListener('click', () => {
            if (win.classList.contains('is-minimized')) {
                win.classList.remove('is-minimized');
                focusWindow(win);
            } else if (win.classList.contains('is-active')) {
                win.classList.add('is-minimized');
                renderTaskbar();
            } else {
                focusWindow(win);
            }
        });
        taskbarTabs.appendChild(tab);
    });
}

// Desktop icon clicks
document.querySelectorAll('.icon-btn[data-window]').forEach((btn) => {
    btn.addEventListener('click', () => openWindow(btn.dataset.window));
});

// Internal & Start Menu open triggers
document.querySelectorAll('[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => openWindow(btn.dataset.open));
});

// Window controls & drag
windows.forEach((win) => {
    win.addEventListener('mousedown', () => focusWindow(win));

    const bar = win.querySelector('.window-bar');
    win.querySelectorAll('.win-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            if (action === 'close') {
                win.classList.remove('is-open', 'is-active', 'is-minimized', 'is-maximized');
                sfx.close();
            } else if (action === 'minimize') {
                win.classList.add('is-minimized');
                sfx.close();
            } else if (action === 'maximize') {
                win.classList.toggle('is-maximized');
                sfx.click();
            }
            renderTaskbar();
        });
    });

    // Dragging (desktop viewports)
    let isDragging = false;
    let offsetX = 0;
    let offsetY = 0;

    bar.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.win-btn')) return;
        if (window.innerWidth <= 700 || win.classList.contains('is-maximized')) return;
        isDragging = true;
        focusWindow(win);
        const rect = win.getBoundingClientRect();
        offsetX = e.clientX - rect.left;
        offsetY = e.clientY - rect.top;
        bar.setPointerCapture(e.pointerId);
    });

    bar.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const maxLeft = window.innerWidth - 100;
        const maxTop = window.innerHeight - 90;
        const nextLeft = Math.max(0, Math.min(e.clientX - offsetX, maxLeft));
        const nextTop = Math.max(0, Math.min(e.clientY - offsetY, maxTop));
        win.style.left = `${nextLeft}px`;
        win.style.top = `${nextTop}px`;
    });

    bar.addEventListener('pointerup', () => {
        isDragging = false;
    });
});

// Start Menu Toggle
startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    startMenu.hidden = !startMenu.hidden;
    sfx.click();
});

document.addEventListener('click', (e) => {
    if (!startMenu.contains(e.target) && e.target !== startBtn) {
        startMenu.hidden = true;
    }
});

// Live Clock
const clockEl = document.getElementById('clock');
function updateClock() {
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    clockEl.textContent = `${h}:${m}`;
}
updateClock();
setInterval(updateClock, 15000);

// Contact Form Demo Handler
const contactForm = document.getElementById('contact-form');
const formStatus = document.getElementById('form-status');
contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    formStatus.textContent = '> MESSAGE QUEUED (DEMO MODE).';
    sfx.send();
    contactForm.reset();
});

// Initial Taskbar Render
renderTaskbar();
