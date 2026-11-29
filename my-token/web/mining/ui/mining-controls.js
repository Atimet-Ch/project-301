import {timing} from '../systems/mining.js';

export function formatMiningTime(ms) {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function mountMiningClock(mining) {
  let deadlineTimer;

  function updateForVisibility() {
    clearTimeout(deadlineTimer);
    const now = performance.now();
    mining.setTimingEnabled(!document.hidden, now);
    mining.update(now);

    // Hidden pages may stop rendering frames or throttle timers. The next
    // visibility event reconciles the same deadline if the timer ran late.
    if (document.hidden && mining.active) {
      deadlineTimer = setTimeout(updateForVisibility, Math.ceil(mining.remainingMs));
    }
  }

  document.addEventListener('visibilitychange', updateForVisibility);
  updateForVisibility();
}

export function mountTimingTrack(track, cursor, feedback, onHit) {
  for (const zone of ['good', 'perfect']) {
    const {radius} = timing[zone];
    track.style.setProperty(`--${zone}-start`, `${timing.target - radius}%`);
    track.style.setProperty(`--${zone}-width`, `${radius * 2}%`);
  }
  track.addEventListener('click', onHit);

  return mining => {
    track.hidden = !mining.timingActive;
    if (mining.timingActive) cursor.style.left = `${mining.position}%`;

    const text = mining.timingActive ? 'Space / click to stop' : mining.result;
    feedback.hidden = !text;
    if (feedback.textContent !== text) feedback.textContent = text;
    feedback.style.color = mining.timingActive ? '' : mining.color ?? '';
  };
}

export function mountPickaxePicker(container, mining, iconUrl) {
  const cards = new Map();

  for (const pickaxe of mining.getPickaxes()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pickaxe-card';
    button.dataset.pickaxeId = pickaxe.id;

    const icon = document.createElement('img');
    icon.src = iconUrl;
    icon.alt = '';
    const name = document.createElement('strong');
    name.textContent = pickaxe.name;
    const time = document.createElement('span');
    time.textContent = `${formatMiningTime(pickaxe.roundMs)} per ore`;
    const details = document.createElement('span');
    details.className = 'pickaxe-details';
    details.append(name, time);
    const state = document.createElement('span');
    state.className = 'pickaxe-state';

    button.append(icon, details, state);
    button.addEventListener('click', () => {
      if (mining.equipPickaxe(pickaxe.id)) refresh();
    });
    container.append(button);
    cards.set(pickaxe.id, {button, state});
  }

  function refresh() {
    for (const pickaxe of mining.getPickaxes()) {
      const {button, state} = cards.get(pickaxe.id);
      button.setAttribute('aria-pressed', String(pickaxe.equipped));
      button.disabled = mining.active || pickaxe.remainingDurability === 0;
      state.textContent = `${pickaxe.remainingDurability}%${pickaxe.equipped ? ' · Equipped' : ''}`;
    }
  }

  refresh();
  return refresh;
}
