import {
  CAR_MODELS,
  CAR_TRIMS,
  carModel,
  carTrim,
  CHARGER_TYPES,
  ENTITY_ROLES,
  findVehicle,
  plateText,
  PLATFORMS,
  resolve,
} from './resolve.js';
import { strings } from './i18n.js';

const VERSION = __VERSION__;
const TAG = 'tesla-charging-3d-card';
// The heavy files sit next to this one and are fetched only when a card is on screen.
const near = (file) => new URL(`${file}?v=${VERSION}`, import.meta.url).href;

const STYLE = `
:host{display:block}
ha-card{position:relative;overflow:hidden;background:#18181a;color:#eceef2;--accent:#34d17b;height:100%;display:flex;flex-direction:column}
.view{position:relative;flex:1 1 auto;min-height:160px;cursor:grab}
.view:active{cursor:grabbing}
.view canvas{display:block;position:absolute;inset:0}
.head{position:absolute;inset:0 0 auto 0;padding:16px 18px;pointer-events:none;z-index:1}
.name{font-size:20px;line-height:1.2;font-weight:600;overflow-wrap:anywhere}
.status{color:#b4bac4;font-size:14px;line-height:1.45}
.charging .status{color:var(--accent)}
.note{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;color:#d5d9e0;pointer-events:none;z-index:1}
.note.solid{background:rgba(24,24,26,.82)}
.note:empty{display:none}
.bar{position:relative;height:4px;background:#34363b}
.bar i{position:absolute;inset:0 auto 0 0;background:var(--accent);transition:width .6s}
.bar b{position:absolute;top:-3px;bottom:-3px;width:2px;background:#eceef2}
dl{margin:0;padding:12px 18px 14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:8px 16px}
dt{font-size:12px;color:#a0a6b1}
dd{margin:0;font-size:17px;font-weight:500;font-variant-numeric:tabular-nums}
[hidden]{display:none!important}
`;
const CAR_FILES = {
  model_y: { standard: 'model-y-standard.glb', premium: 'car.glb', performance: 'model-y-performance.glb' },
  model_3: {
    standard: 'model-3-standard.glb',
    premium: 'model-3.glb',
    performance: 'model-3-performance.glb',
  },
};
const carFile = (hass, config) => CAR_FILES[carModel(hass, config)][carTrim(hass, config)];
const ACCENT = {
  supercharger_v4: '#ff6b72',
  supercharger_v3: '#ff6b72',
  supercharger_v2: '#ff6b72',
  wall_connector: '#34d17b',
  mobile_connector: '#4db8ff',
  third_party: '#5fd83c',
};

class TeslaCharging3dCard extends HTMLElement {
  static getStubConfig(hass) {
    const device = hass && findVehicle(hass);
    return device ? { device, charger: 'auto' } : { charger: 'auto' };
  }

  static getConfigElement() {
    return document.createElement(`${TAG}-editor`);
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    if (config.charger && config.charger !== 'auto' && !CHARGER_TYPES.includes(config.charger)) {
      throw new Error(`charger must be auto or one of: ${CHARGER_TYPES.join(', ')}`);
    }
    if (config.model && config.model !== 'auto' && !CAR_MODELS.includes(config.model)) {
      throw new Error(`model must be auto or one of: ${CAR_MODELS.join(', ')}`);
    }
    if (config.trim && config.trim !== 'auto' && !CAR_TRIMS.includes(config.trim)) {
      throw new Error(`trim must be auto or one of: ${CAR_TRIMS.join(', ')}`);
    }
    if (config.supercharger_version && !['v2', 'v3', 'v4'].includes(config.supercharger_version)) {
      throw new Error('supercharger_version must be v4, v3 or v2');
    }
    const look = (c) => JSON.stringify([c?.paint, c?.zoom, c?.model_url]);
    const restart = this.config && look(this.config) !== look(config);
    this.config = config;
    this.build();
    if (restart) this.stop();
    else this.scene?.setPlate(...plateText(config));
    this.style.setProperty('--view-height', `${config.height ?? 320}px`);
    this.update();
    if (this.isConnected) this.start();
  }

  set hass(hass) {
    const before = this._hass;
    this._hass = hass;
    if (!this.config) return;
    const watched = this.watched;
    const same =
      before &&
      watched &&
      before.entities === hass.entities &&
      before.locale === hass.locale &&
      watched.every((id) => before.states[id] === hass.states[id]);
    if (!same) this.update();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return Math.ceil((this.config?.height ?? 320) / 50) + 1;
  }

  getGridOptions() {
    return { columns: 12, rows: 7, min_columns: 6, min_rows: 4 };
  }

  connectedCallback() {
    clearTimeout(this.leaving);
    if (this.config) this.start();
    // Keeps "time left" honest when it comes from a timestamp.
    this.clock = setInterval(() => this.update(), 30000);
  }

  disconnectedCallback() {
    clearInterval(this.clock);
    // Dashboards move cards around: free the GPU only when the card is really gone.
    this.leaving = setTimeout(() => this.stop(), 1500);
  }

  build() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: 'open' }).innerHTML = `<style>${STYLE}
      .view{height:var(--view-height,320px)}</style>
      <ha-card>
        <div class="view" role="img">
          <div class="head"><div class="name"></div><div class="status"></div></div>
          <div class="note"></div>
        </div>
        <div class="bar"><i></i><b></b></div>
        <dl></dl>
      </ha-card>`;
    const $ = (selector) => this.shadowRoot.querySelector(selector);
    this.el = {
      card: $('ha-card'),
      view: $('.view'),
      name: $('.name'),
      status: $('.status'),
      note: $('.note'),
      bar: $('.bar'),
      fill: $('.bar i'),
      mark: $('.bar b'),
      stats: $('dl'),
    };
  }

  update() {
    const hass = this._hass;
    if (!hass || !this.config || !this.el) return;
    const { el, config } = this;
    const t = strings(hass);
    const data = resolve(hass, config);
    this.watched = [...Object.values(data.ids), config.charger_entity].filter(Boolean);
    const format = (value, digits = 0) =>
      new Intl.NumberFormat(hass.locale?.language ?? hass.language, { maximumFractionDigits: digits }).format(
        value,
      );

    // The car can change while the card is up: another choice, or a device that has just been loaded.
    if (this.shown && this.shown !== carFile(hass, config)) this.stop();
    if (this.isConnected && !this.failed) this.start();

    const plugged = data.status !== 'disconnected';
    const charging = data.status === 'charging';
    el.card.classList.toggle('charging', charging);
    el.card.style.setProperty('--accent', plugged ? ACCENT[data.charger] : '#34d17b');
    el.name.textContent = config.name ?? hass.devices?.[config.device ?? findVehicle(hass)]?.name ?? 'Tesla';
    el.status.textContent = data.configured
      ? plugged
        ? `${t[data.status]} · ${t[data.charger]}`
        : t.disconnected
      : '';
    el.view.setAttribute('aria-label', `${t.view}. ${el.status.textContent}`);

    el.bar.hidden = data.battery === undefined;
    el.fill.style.width = `${Math.min(100, Math.max(0, data.battery ?? 0))}%`;
    el.mark.hidden = data.limit === undefined;
    el.mark.style.left = `calc(${data.limit ?? 0}% - 1px)`;

    const duration = (minutes) => {
      const total = Math.max(1, Math.round(minutes));
      const h = Math.floor(total / 60);
      return h ? `${h} h ${total % 60} min` : `${total} min`;
    };
    const rows = [
      data.battery !== undefined && [t.battery, `${format(data.battery)}%`],
      charging && data.power !== undefined && [t.power, `${format(data.power, 1)} kW`],
      plugged && data.energy !== undefined && [t.added, `${format(data.energy, 1)} ${data.energyUnit}`],
      data.minutes !== undefined && [t.left, duration(data.minutes)],
      data.limit !== undefined && [t.limit, `${format(data.limit)}%`],
    ].filter(Boolean);
    el.stats.replaceChildren(
      ...rows.map(([label, value]) => {
        const box = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = label;
        dd.textContent = value;
        box.append(dt, dd);
        return box;
      }),
    );
    el.stats.hidden = config.show_stats === false || !rows.length;

    this.message = data.configured ? '' : t.no_car;
    this.showNote();
    this.sceneState = { charger: data.charger, show: data.showCharger, plugged, charging };
    this.scene?.setState(this.sceneState);
  }

  showNote() {
    const t = strings(this._hass);
    this.el.note.classList.toggle('solid', Boolean(this.message));
    this.el.note.textContent =
      this.message || (this.failed ? t.failed : this.scene?.ready ? '' : `${t.loading}…`);
  }

  async start() {
    if (this.scene || this.starting || !this._hass) return;
    const ticket = (this.starting = {});
    this.failed = false;
    const file = (this.shown = carFile(this._hass, this.config));
    try {
      const { ChargingScene } = await import(near('tesla-charging-3d-scene.js'));
      if (this.starting !== ticket) return;
      const { config, el } = this;
      const [plate, plateCountry] = plateText(config);
      const scene = (this.scene = new ChargingScene(el.view, {
        car: carModel(this._hass, config),
        modelUrl: config.model_url ?? near(file),
        paint: config.paint?.map((value) => value / 255),
        plate,
        plateCountry,
        zoom: config.zoom,
      }));
      if (this.sceneState) scene.setState(this.sceneState);
      this.sizes = new ResizeObserver(() => scene.resize(el.view.clientWidth, el.view.clientHeight));
      this.sizes.observe(el.view);
      this.onScreen = new IntersectionObserver(([entry]) => scene.setVisible(entry.isIntersecting));
      this.onScreen.observe(el.view);
      await scene.load();
    } catch (error) {
      if (this.starting !== ticket) return;
      console.error(TAG, error);
      this.stop();
      this.failed = true;
    } finally {
      if (this.starting === ticket) this.starting = null;
    }
    if (this._hass) this.showNote();
  }

  stop() {
    this.starting = null;
    this.sizes?.disconnect();
    this.onScreen?.disconnect();
    this.scene?.dispose();
    this.scene = this.shown = undefined;
  }
}

class TeslaCharging3dCardEditor extends HTMLElement {
  setConfig(config) {
    this.config = config;
    this.render();
  }

  set hass(hass) {
    this._hass = hass;
    this.render();
  }

  schema() {
    const t = strings(this._hass);
    const pick = (name, values, extra = {}) => ({
      name,
      ...extra,
      selector: {
        select: {
          mode: 'dropdown',
          options: values.map((v) => ({ value: v, label: t[v] ?? v.toUpperCase() })),
        },
      },
    });
    const automatic = (this.config.charger ?? 'auto') === 'auto';
    return [
      { name: 'name', selector: { text: {} } },
      {
        name: 'device',
        selector: { device: { filter: PLATFORMS.map((integration) => ({ integration })) } },
      },
      pick('model', ['auto', ...CAR_MODELS]),
      pick('trim', ['auto', ...CAR_TRIMS]),
      pick('charger', ['auto', ...CHARGER_TYPES]),
      ...(automatic
        ? [
            {
              name: 'detection',
              type: 'expandable',
              flatten: true,
              title: t.form.detection,
              schema: [
                pick('supercharger_version', ['v4', 'v3', 'v2']),
                pick('home_charger', ['wall_connector', 'mobile_connector', 'third_party']),
                pick('fast_charger', ['supercharger', 'third_party']),
                pick('ac_charger', ['third_party', 'wall_connector', 'mobile_connector']),
                { name: 'charger_entity', selector: { entity: {} } },
              ],
            },
          ]
        : [{ name: 'always_show_charger', selector: { boolean: {} } }]),
      {
        name: 'look',
        type: 'expandable',
        flatten: true,
        title: t.form.look,
        schema: [
          { name: 'paint', selector: { color_rgb: {} } },
          { name: 'plate', selector: { text: {} } },
          { name: 'plate_country', selector: { text: {} } },
          {
            name: 'height',
            selector: { number: { min: 200, max: 800, step: 10, unit_of_measurement: 'px' } },
          },
          { name: 'show_stats', selector: { boolean: {} } },
          { name: 'zoom', selector: { boolean: {} } },
        ],
      },
      {
        name: 'entities',
        type: 'expandable',
        title: t.form.entities,
        schema: ENTITY_ROLES.map((name) => ({ name, selector: { entity: {} } })),
      },
    ];
  }

  render() {
    if (!this._hass || !this.config) return;
    if (!this.form) {
      this.form = document.createElement('ha-form');
      this.form.computeLabel = (field) => strings(this._hass).form[field.name] ?? field.name;
      this.form.addEventListener('value-changed', (event) => {
        event.stopPropagation();
        const config = { ...event.detail.value };
        for (const key of Object.keys(config)) {
          if (config[key] === '' || config[key] === undefined || config[key] === null) delete config[key];
        }
        if (config.entities) {
          config.entities = Object.fromEntries(Object.entries(config.entities).filter(([, id]) => id));
          if (!Object.keys(config.entities).length) delete config.entities;
        }
        for (const [key, value] of Object.entries(DEFAULTS)) if (config[key] === value) delete config[key];
        this.dispatchEvent(
          new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }),
        );
      });
      this.append(this.form);
    }
    this.form.hass = this._hass;
    this.form.schema = this.schema();
    this.form.data = { ...DEFAULTS, ...this.config };
  }
}
const DEFAULTS = {
  model: 'auto',
  trim: 'auto',
  charger: 'auto',
  supercharger_version: 'v4',
  home_charger: 'wall_connector',
  fast_charger: 'supercharger',
  ac_charger: 'third_party',
  always_show_charger: false,
  height: 320,
  show_stats: true,
  zoom: false,
};

if (!customElements.get(TAG)) {
  customElements.define(TAG, TeslaCharging3dCard);
  customElements.define(`${TAG}-editor`, TeslaCharging3dCardEditor);
  window.customCards = window.customCards ?? [];
  window.customCards.push({
    type: TAG,
    name: 'Tesla Charging 3D',
    description: 'Your car in 3D, plugged into the charger it is really using.',
    preview: false,
  });
}
