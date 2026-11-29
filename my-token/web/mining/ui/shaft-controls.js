import {gearParts} from '../systems/mining/gear-parts.js';

export function mountShaftPanel(panel, shaft, {assetBase, onUpgrade, onRide, onSurface, onLoad, onUnload}) {
  panel.innerHTML = `
    <div class="shaft-summary">
      <img data-cart-icon alt="">
      <div><strong data-cart-name></strong><div class="shaft-depth" data-current-depth></div></div>
      <dl class="shaft-metrics">
        <div><dt>Cargo</dt><dd data-cart-cargo></dd></div>
        <div><dt>Speed</dt><dd data-cart-speed></dd></div>
        <div><dt>Depth limit</dt><dd data-cart-depth></dd></div>
      </dl>
    </div>
    <h3>Gear parts</h3>
    <ul class="shaft-parts"></ul>
    <div class="shaft-upgrades">
      <article class="shaft-upgrade-card">
        <h3>Cart tier</h3>
        <p data-benefit="cart"></p>
        <ul class="shaft-recipe" data-cost="cart" aria-label="Parts needed for cart tier"></ul>
        <button type="button" data-upgrade="cart">Upgrade cart tier</button>
      </article>
      <article class="shaft-upgrade-card">
        <h3>Cart speed</h3>
        <p data-benefit="speed"></p>
        <ul class="shaft-recipe" data-cost="speed" aria-label="Parts needed for cart speed"></ul>
        <button type="button" data-upgrade="speed">Upgrade speed</button>
      </article>
    </div>
    <h3>Cart cargo</h3>
    <div class="shaft-actions">
      <button type="button" data-load>Load backpack</button>
      <button type="button" data-unload>Unload to warehouse</button>
    </div>
    <h3>Shaft depths</h3>
    <ol class="shaft-biomes"></ol>
    <div class="shaft-actions">
      <button type="button" data-ride="-1"></button>
      <button type="button" data-ride="1"></button>
      <button type="button" data-surface>Return to surface</button>
    </div>
    <p class="shaft-station-note">Choose a different biome at the surface cave entrance.</p>
    <p class="shaft-station-note" data-station-note hidden>Use a Collect station to load cargo, upgrade, or board the cart.</p>
  `;

  const find = selector => panel.querySelector(selector);
  const partRows = gearParts.map(({id, name}) => {
    const row = document.createElement('li');
    row.className = `shaft-part shaft-part-${id}`;
    find('.shaft-parts').append(row);
    return {row, id, name};
  });
  const biomeRows = shaft.floors.biomes.map(biome => {
    const row = document.createElement('li');
    find('.shaft-biomes').append(row);
    return {row, biome};
  });
  for (const kind of ['cart', 'speed']) find(`[data-upgrade="${kind}"]`).onclick = () => onUpgrade(kind);
  for (const delta of [-1, 1]) find(`[data-ride="${delta}"]`).onclick = () => onRide(delta);
  find('[data-surface]').onclick = onSurface;
  find('[data-load]').onclick = onLoad;
  find('[data-unload]').onclick = onUnload;

  let previousState;
  return ({atStation, busy}) => {
    const {tier, speed, cart, supplies, floors, maxDepth} = shaft;
    const state = JSON.stringify([tier, speed, floors.floor, shaft.cargo.length, supplies.cargo.length,
      supplies.stock.length, supplies.gearParts, atStation, busy, shaft.onSurface]);
    if (state === previousState) return;
    previousState = state;

    find('[data-cart-icon]').src = `${assetBase}/carts/${cart.asset}`;
    find('[data-cart-name]').textContent = `Tier ${tier} · ${cart.name}`;
    find('[data-current-depth]').textContent = shaft.onSurface ? 'At the surface' : `${floors.name} · ${floors.depth} m`;
    find('[data-cart-cargo]').textContent = `${shaft.cargo.length} / ${cart.capacity} items`;
    find('[data-cart-speed]').textContent = `${speed} m/s`;
    find('[data-cart-depth]').textContent = `${maxDepth} m`;
    for (const {row, id, name} of partRows) row.textContent = `${name} × ${supplies.gearParts[id] ?? 0}`;

    const ready = atStation && !busy;
    for (const [kind, next] of [['cart', shaft.nextCart], ['speed', shaft.nextSpeed]]) {
      const button = find(`[data-upgrade="${kind}"]`);
      const benefit = find(`[data-benefit="${kind}"]`);
      const recipe = find(`[data-cost="${kind}"]`);
      button.disabled = !ready || !next || !supplies.hasGearParts(next.cost);
      button.textContent = !next ? 'Fully upgraded' : kind === 'cart' ? `Upgrade to Tier ${tier + 1}` : `Upgrade to ${next.metersPerSecond} m/s`;
      benefit.textContent = !next ? 'Maximum upgrade reached.' : kind === 'cart'
        ? `${next.name} · ${cart.capacity} → ${next.capacity} items · ${maxDepth} → ${shaft.nextMaxDepth} m`
        : `${speed} → ${next.metersPerSecond} m/s · 40 m ride in ${formatRideTime(40_000 / next.metersPerSecond)}`;
      recipe.replaceChildren();
      for (const part of gearParts) {
        const required = next?.cost[part.id];
        if (!required) continue;
        const available = supplies.gearParts[part.id] ?? 0;
        const cost = document.createElement('li');
        cost.classList.toggle('shaft-part-ready', available >= required);
        cost.textContent = `${part.name} ${available}/${required}`;
        recipe.append(cost);
      }
    }

    find('[data-load]').disabled = !ready || !supplies.cargo.length || shaft.cargo.length >= cart.capacity;
    find('[data-unload]').disabled = !ready || !shaft.cargo.length;
    for (const {row, biome} of biomeRows) {
      const current = !shaft.onSurface && floors.level.biome === biome;
      const locked = biome.requiredTier > tier;
      row.classList.toggle('shaft-biome-current', current);
      row.textContent = `${biome.name} · ${biome.depths[0]}–${biome.depths.at(-1)} m${locked ? ` · Cart tier ${biome.requiredTier}` : ''}`;
    }
    for (const delta of [-1, 1]) {
      const target = shaft.route(delta);
      const button = find(`[data-ride="${delta}"]`);
      button.disabled = !ready || !target;
      const direction = delta === 1 ? 'Down' : 'Up';
      button.textContent = !target ? `${direction} · End of biome`
        : `${direction} to ${target.depth} m · ${formatRideTime(target.durationMs)}`;
    }
    const surface = shaft.surfaceRoute();
    const leave = find('[data-surface]');
    leave.disabled = !ready || !surface;
    leave.textContent = surface?.durationMs ? `Return to surface · ${formatRideTime(surface.durationMs)}` : 'Return to surface';
    find('[data-station-note]').hidden = atStation || shaft.onSurface;
  };
}

function formatRideTime(ms) {
  return `${Math.ceil(ms / 100) / 10} s`;
}

export function mountBiomePicker(dialog, shaft, onChoose) {
  dialog.innerHTML = `
    <div class="biome-picker-header">
      <div><h2 id="biomePickerTitle">Choose a biome</h2><p>Board from the cave entrance.</p></div>
      <button type="button" data-close-biomes autofocus>Close</button>
    </div>
    <div class="biome-options"></div>
  `;
  dialog.querySelector('[data-close-biomes]').onclick = () => dialog.close();
  const options = dialog.querySelector('.biome-options');
  return () => {
    if (dialog.open || !shaft.onSurface || shaft.trip) return false;
    options.replaceChildren();
    for (const [index, biome] of shaft.floors.biomes.entries()) {
      const route = shaft.entryRoute(index);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'biome-choice';
      button.disabled = route.locked;
      button.dataset.biomeIndex = index;
      button.style.setProperty('--biome-color', biome.ground);
      const name = document.createElement('strong');
      name.textContent = biome.name;
      const depth = document.createElement('span');
      depth.textContent = `${biome.depths[0]}–${biome.depths.at(-1)} m`;
      const details = document.createElement('span');
      details.className = 'biome-choice-detail';
      details.textContent = route.locked ? `Requires Cart Tier ${biome.requiredTier}`
        : route.durationMs ? `Board cart · ${formatRideTime(route.durationMs)}` : 'Enter cave';
      button.append(name, depth, details);
      button.onclick = () => {
        if (onChoose(index)) dialog.close();
      };
      options.append(button);
    }
    dialog.showModal();
    return true;
  };
}

export function mountRideStatus(dialog, assetBase) {
  dialog.innerHTML = `
    <div class="shaft-ride-card">
      <img alt="">
      <h2 id="rideTitle"></h2>
      <p data-ride-details></p>
      <progress aria-label="Cart ride progress" max="1"></progress>
      <span class="shaft-ride-time"></span>
    </div>
  `;
  dialog.addEventListener('cancel', event => event.preventDefault());
  const title = dialog.querySelector('h2');
  const details = dialog.querySelector('[data-ride-details]');
  const icon = dialog.querySelector('img');
  const progress = dialog.querySelector('progress');
  const time = dialog.querySelector('.shaft-ride-time');
  let previousTrip;
  return (trip, now) => {
    if (!trip) {
      if (dialog.open) dialog.close();
      previousTrip = null;
      return;
    }
    if (trip !== previousTrip) {
      const direction = trip.kind === 'entry' || trip.delta === 1 ? 'Descending to' : 'Ascending to';
      title.textContent = trip.kind === 'surface' ? 'Returning to the surface' : `${direction} ${trip.biome.name}`;
      const route = trip.kind === 'surface' ? `${trip.distance} m ascent`
        : trip.kind === 'entry' ? `${trip.depth} m depth` : `${trip.depth} m depth · ${trip.distance} m ride`;
      details.textContent = `${route} · ${trip.speed} m/s`;
      icon.src = `${assetBase}/carts/${trip.asset}`;
      previousTrip = trip;
      dialog.showModal();
    }
    time.textContent = `${formatRideTime(Math.max(0, trip.endsAt - now))} remaining`;
    progress.value = Math.max(0, Math.min(1, (now - trip.startedAt) / Math.max(1, trip.durationMs)));
  };
}
