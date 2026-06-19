import { MOUSE_ORDER, MOUSE_TYPES } from '../config/mice.js';

export class Hud {
  constructor(root) {
    this.root = root;
    this.elements = {};
    this.render();
  }

  attach(game) {
    this.game = game;
    this.root.addEventListener('click', (event) => {
      const button = event.target.closest('[data-mouse]');
      if (button) {
        this.game.selectedMouseType = button.dataset.mouse;
        this.renderMouseButtons();
      }
    });
    this.elements.pause.addEventListener('click', () => {
      this.game.paused = !this.game.paused;
      this.update(this.game);
    });
    this.elements.restart.addEventListener('click', () => this.game.restart());
    this.elements.debug.addEventListener('click', () => {
      this.game.debug = !this.game.debug;
      this.update(this.game);
    });
  }

  render() {
    this.root.innerHTML = `
      <section class="top-strip">
        <div class="brand">Mouse Wars</div>
        <div class="meter"><span>Core</span><b data-core>120 / 120</b></div>
        <div class="meter"><span>Wave</span><b data-wave>0</b></div>
        <div class="meter"><span>Enemies</span><b data-enemies>0</b></div>
        <button data-pause type="button">Pause</button>
        <button data-restart type="button">Restart</button>
        <button data-debug type="button">Debug</button>
      </section>
      <aside class="mouse-panel">
        <div class="panel-title">Mice</div>
        <div data-mouse-buttons class="mouse-buttons"></div>
      </aside>
      <aside class="debug-panel" data-debug-panel></aside>
    `;
    this.elements = {
      core: this.root.querySelector('[data-core]'),
      wave: this.root.querySelector('[data-wave]'),
      enemies: this.root.querySelector('[data-enemies]'),
      pause: this.root.querySelector('[data-pause]'),
      restart: this.root.querySelector('[data-restart]'),
      debug: this.root.querySelector('[data-debug]'),
      mouseButtons: this.root.querySelector('[data-mouse-buttons]'),
      debugPanel: this.root.querySelector('[data-debug-panel]')
    };
    this.renderMouseButtons();
  }

  renderMouseButtons() {
    this.elements.mouseButtons.innerHTML = MOUSE_ORDER.map((type) => {
      const mouse = MOUSE_TYPES[type];
      const selected = this.game?.selectedMouseType === type ? ' selected' : '';
      return `
        <button class="mouse-button${selected}" data-mouse="${type}" type="button" title="${mouse.role}">
          <span class="swatch" style="--swatch:${mouse.color};--accent:${mouse.accent}"></span>
          <span>${mouse.name}</span>
        </button>
      `;
    }).join('');
  }

  update(game) {
    this.elements.core.textContent = `${Math.max(0, Math.ceil(game.core.hp))} / ${game.core.maxHp}`;
    this.elements.wave.textContent = String(game.waveManager.wave);
    this.elements.enemies.textContent = String(game.enemies.length);
    this.elements.pause.textContent = game.paused ? 'Resume' : 'Pause';
    this.elements.debug.classList.toggle('active', game.debug);
    this.elements.debugPanel.hidden = !game.debug;
    if (!game.debug) return;

    const selected = game.findMouse(game.selectedMouseId) ?? game.mice[game.mice.length - 1];
    if (!selected) {
      this.elements.debugPanel.innerHTML = '<div class="panel-title">Debug</div><p>No mice placed.</p>';
      return;
    }
    const cooldowns = Object.entries(selected.cooldowns)
      .map(([key, value]) => `<span>${key}: ${(value / 1000).toFixed(1)}s</span>`)
      .join('');
    this.elements.debugPanel.innerHTML = `
      <div class="panel-title">Selected AI</div>
      <dl>
        <dt>Type</dt><dd>${selected.name}</dd>
        <dt>State</dt><dd>${selected.state}</dd>
        <dt>Target</dt><dd>${selected.currentTargetId ?? 'none'}</dd>
        <dt>Action</dt><dd>${selected.chosenAction}</dd>
        <dt>Utility</dt><dd>${selected.topUtilityScore.toFixed(2)}</dd>
        <dt>Signal</dt><dd>${selected.reactingSignal ?? 'none'}</dd>
      </dl>
      <div class="cooldowns">${cooldowns}</div>
    `;
  }
}
