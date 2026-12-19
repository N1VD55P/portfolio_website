// Subtle 1px scroll progress bar
const progressBar = document.getElementById('scroll-progress');
function updateProgress() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - doc.clientHeight;
    const pct = max > 0 ? (doc.scrollTop / max) * 100 : 0;
    progressBar.style.width = `${pct}%`;
}
window.addEventListener('scroll', updateProgress, { passive: true });
updateProgress();

// Toast helper
const toast = document.getElementById('toast');
let toastTimer = null;
function showToast(msg, duration = 2800) {
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.hidden = true;
    }, duration);
}

// One-click email copy
const copyBtn = document.getElementById('copy-email');
const copyStatus = document.getElementById('copy-status');
async function copyEmail() {
    const email = copyBtn.dataset.email;
    try {
        await navigator.clipboard.writeText(email);
        copyStatus.textContent = `Copied ${email} to clipboard.`;
        showToast(`copied: ${email}`);
    } catch {
        copyStatus.textContent = `Email: ${email}`;
        showToast(email);
    }
}
copyBtn.addEventListener('click', copyEmail);

// One-click Discord copy
const copyDiscordBtn = document.getElementById('copy-discord');
if (copyDiscordBtn) {
    copyDiscordBtn.addEventListener('click', async () => {
        const handle = copyDiscordBtn.dataset.discord;
        try {
            await navigator.clipboard.writeText(handle);
            copyStatus.textContent = `Copied Discord handle ${handle} to clipboard.`;
            showToast(`copied: ${handle}`);
        } catch {
            copyStatus.textContent = `Discord: ${handle}`;
            showToast(handle);
        }
    });
}

// Command palette ( / or Ctrl+K )
const palette = document.getElementById('cmd-palette');
const cmdTrigger = document.getElementById('cmd-trigger');
const cmdClose = document.getElementById('cmd-close');
const cmdInput = document.getElementById('cmd-input');
const cmdItems = Array.from(document.querySelectorAll('#cmd-list li'));

function openPalette() {
    cmdInput.value = '';
    cmdItems.forEach((li) => (li.hidden = false));
    if (typeof palette.showModal === 'function') {
        palette.showModal();
    } else {
        palette.setAttribute('open', '');
    }
    cmdInput.focus();
}

function closePalette() {
    if (typeof palette.close === 'function' && palette.open) {
        palette.close();
    } else {
        palette.removeAttribute('open');
    }
}

cmdTrigger.addEventListener('click', openPalette);
cmdClose.addEventListener('click', closePalette);
palette.addEventListener('click', (e) => {
    if (e.target === palette) closePalette();
});

cmdInput.addEventListener('input', () => {
    const q = cmdInput.value.trim().toLowerCase();
    cmdItems.forEach((li) => {
        li.hidden = !li.textContent.toLowerCase().includes(q);
    });
});

cmdItems.forEach((li) => {
    const btn = li.querySelector('button');
    btn.addEventListener('click', () => {
        const jump = btn.dataset.jump;
        const action = btn.dataset.action;
        closePalette();
        if (jump) {
            document.querySelector(jump)?.scrollIntoView({ behavior: 'smooth' });
        } else if (action === 'copy-email') {
            copyEmail();
        }
    });
});

// Keyboard shortcuts + subtle Neovim Easter egg (:q / :wq)
let keyBuffer = '';
document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openPalette();
        return;
    }

    if (isTyping) return;

    if (e.key === '/') {
        e.preventDefault();
        openPalette();
        return;
    }

    if (e.key.length === 1) {
        keyBuffer = (keyBuffer + e.key).slice(-4);
        if (keyBuffer.endsWith(':wq')) {
            showToast('E162: Nothing to write — just close the tab (or say hello).');
            keyBuffer = '';
        } else if (keyBuffer.endsWith(':q')) {
            showToast("Can't quit this page either. Welcome to Neovim.");
            keyBuffer = '';
        }
    }
});

// Live GitHub Activity (latest public events, with repo fallback)
const activityFeed = document.getElementById('activity-feed');

function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
}

function renderActivityRow(dateText, nodes, label) {
    const li = document.createElement('li');
    li.className = 'activity-row';

    const dateSpan = document.createElement('span');
    dateSpan.className = 'activity-date';
    dateSpan.textContent = dateText;

    const textSpan = document.createElement('span');
    textSpan.className = 'activity-text';
    nodes.forEach((node) => {
        textSpan.appendChild(typeof node === 'string' ? document.createTextNode(node) : node);
    });

    const typeSpan = document.createElement('span');
    typeSpan.className = 'activity-type';
    typeSpan.textContent = label;

    li.append(dateSpan, textSpan, typeSpan);
    return li;
}

function makeRepoLink(text, url) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = text;
    return a;
}

async function loadGitHubActivity() {
    if (!activityFeed) return;
    try {
        const res = await fetch('https://api.github.com/users/N1VD55P/events/public?per_page=10');
        if (!res.ok) throw new Error('events unavailable');
        const events = await res.json();
        const items = events
            .filter((ev) => ev.type === 'PushEvent' || ev.type === 'CreateEvent')
            .slice(0, 5);
        if (!items.length) throw new Error('no events');

        activityFeed.innerHTML = '';
        items.forEach((ev) => {
            const repo = ev.repo?.name || 'N1VD55P';
            const repoUrl = `https://github.com/${repo}`;
            const date = formatDate(ev.created_at);
            let nodes = ['Updated ', makeRepoLink(repo, repoUrl)];
            let tag = ev.type.replace('Event', '').toLowerCase();

            if (ev.type === 'PushEvent') {
                const commits = ev.payload?.commits || [];
                const latest = commits[commits.length - 1]?.message?.split('\n')[0];
                nodes = latest
                    ? [makeRepoLink(repo, repoUrl), ` — ${latest}`]
                    : ['Pushed to ', makeRepoLink(repo, repoUrl)];
                tag = 'commit';
            } else if (ev.type === 'CreateEvent') {
                nodes = [`Created ${ev.payload?.ref_type || 'ref'} in `, makeRepoLink(repo, repoUrl)];
                tag = 'create';
            } else if (ev.type === 'WatchEvent') {
                nodes = ['Starred ', makeRepoLink(repo, repoUrl)];
                tag = 'star';
            } else if (ev.type === 'ForkEvent') {
                nodes = ['Forked ', makeRepoLink(repo, repoUrl)];
                tag = 'fork';
            }

            activityFeed.appendChild(renderActivityRow(date, nodes, tag));
        });
    } catch {
        activityFeed.innerHTML = '';
        activityFeed.appendChild(
            renderActivityRow(
                'offline',
                ['Could not fetch live feed right now. View latest commits on ', makeRepoLink('github.com/N1VD55P', 'https://github.com/N1VD55P')],
                'github'
            )
        );
    }
}

loadGitHubActivity();

// Console greeting for curious engineers
console.log(
    '%cnavdeep.dev %c— plain HTML, CSS & JS. No bloat, no trackers.',
    'color:#D4A373;font-family:monospace;font-weight:bold;',
    'color:#8F8C85;font-family:monospace;'
);
