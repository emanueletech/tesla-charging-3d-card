// Works out what the card should show from the Home Assistant states. No DOM, no 3D: easy to test.

export const PLATFORMS = ['tesla_fleet', 'teslemetry', 'tessie'];

export const CHARGER_TYPES = [
  'supercharger_v4',
  'supercharger_v3',
  'supercharger_v2',
  'wall_connector',
  'mobile_connector',
  'third_party',
];

export const CAR_MODELS = ['model_y', 'model_3'];
export const CAR_TRIMS = ['standard', 'premium', 'performance'];

// role: [domain, translation keys in order of preference]
const ROLES = {
  charging_state: ['sensor', ['charge_state_charging_state']],
  battery: ['sensor', ['charge_state_battery_level', 'charge_state_usable_battery_level']],
  power: ['sensor', ['charge_state_charger_power']],
  energy_added: ['sensor', ['charge_state_charge_energy_added']],
  time_to_full: ['sensor', ['charge_state_minutes_to_full_charge']],
  charge_limit: ['number', ['charge_state_charge_limit_soc']],
  fast_charger_type: ['sensor', ['charge_state_fast_charger_type']],
  location: ['device_tracker', ['location']],
};
export const ENTITY_ROLES = Object.keys(ROLES);

const MISSING = new Set([undefined, null, '', 'unknown', 'unavailable']);

const isVehicle = (entity) =>
  PLATFORMS.includes(entity.platform) &&
  entity.translation_key === 'charge_state_charging_state' &&
  entity.entity_id.startsWith('sensor.');

/** Text and country code for the number plates. YAML may hand over a bare number. */
export function plateText(config) {
  const clean = (value, length) =>
    String(value ?? '')
      .trim()
      .toUpperCase()
      .slice(0, length);
  return [clean(config?.plate, 12), clean(config?.plate_country, 3)];
}

/** Device id of the first car added by one of the supported integrations. */
export function findVehicle(hass) {
  return Object.values(hass.entities ?? {}).find(isVehicle)?.device_id;
}

/** The car to draw: the one in the card configuration, else what the integration says it is. */
export function carModel(hass, config) {
  if (CAR_MODELS.includes(config.model)) return config.model;
  const device = hass?.devices?.[config.device ?? findVehicle(hass ?? {})];
  return /model\s*3/i.test(device?.model ?? '') ? 'model_3' : 'model_y';
}

/** The version of that car. The integrations rarely tell, so `auto` mostly ends up on the Premium. */
export function carTrim(hass, config) {
  if (CAR_TRIMS.includes(config.trim)) return config.trim;
  const device = hass?.devices?.[config.device ?? findVehicle(hass ?? {})];
  return device?.model?.match(/standard|performance/i)?.[0].toLowerCase() ?? 'premium';
}

/** Entity id for each role: the ones in the card configuration win over the ones found on the device. */
export function findEntities(hass, config) {
  const manual = config.entities ?? {};
  // Someone who lists entities by hand and picks no device does not want ours mixed in.
  const device = config.device ?? (Object.values(manual).some(Boolean) ? undefined : findVehicle(hass));
  const own = device ? Object.values(hass.entities ?? {}).filter((e) => e.device_id === device) : [];
  const found = {};
  for (const [role, [domain, keys]] of Object.entries(ROLES)) {
    const match = keys
      .map((key) => own.find((e) => e.translation_key === key && e.entity_id.startsWith(`${domain}.`)))
      .find(Boolean);
    found[role] = manual[role] || match?.entity_id;
  }
  return found;
}

const stateOf = (hass, id) => {
  const state = id ? hass.states[id] : undefined;
  return state && !MISSING.has(state.state) ? state : undefined;
};
const numberOf = (state) => {
  const value = state ? parseFloat(state.state) : NaN;
  return Number.isFinite(value) ? value : undefined;
};

function readPower(state) {
  const value = numberOf(state);
  if (value === undefined) return undefined;
  return state.attributes?.unit_of_measurement === 'W' ? value / 1000 : value;
}

/** Minutes left, from a timestamp (official integrations) or from a duration (h, min or s). */
export function readMinutes(state, now = Date.now()) {
  if (!state) return undefined;
  if (state.attributes?.device_class === 'timestamp' || /^\d{4}-\d\d-\d\dT/.test(state.state)) {
    const minutes = (Date.parse(state.state) - now) / 60000;
    return Number.isFinite(minutes) && minutes > 0 ? minutes : undefined;
  }
  const value = numberOf(state);
  if (!(value > 0)) return undefined;
  const unit = state.attributes?.unit_of_measurement;
  return unit === 'h' ? value * 60 : unit === 's' ? value / 60 : value;
}

/** Normalises the wording of the different integrations. */
export function readChargingState(state, power) {
  const value = String(state?.state ?? '').toLowerCase();
  if (/^(charging|on|starting)$/.test(value)) return 'charging';
  if (/^(complete|stopped|no_power|nopower|connected|pending)$/.test(value))
    return value === 'complete' ? 'complete' : 'connected';
  if (!state && power > 0) return 'charging';
  return 'disconnected';
}

/** Turns free text such as "Supercharger V3" or "Wall Connector" into one of our charger types. */
export function parseCharger(text, version = 'v4') {
  const value = String(text ?? '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (CHARGER_TYPES.includes(value)) return value;
  if (/super|^v[234]$/.test(value)) return `supercharger_${value.match(/v([234])/)?.[0] ?? version}`;
  if (/wall/.test(value)) return 'wall_connector';
  if (/mobile|portable|umc|carichino/.test(value)) return 'mobile_connector';
  if (/third|other|public|ccs|chademo|colonnina/.test(value)) return 'third_party';
  return undefined;
}

/** Fast chargers are never at home: above this power (kW) it cannot be AC. */
const DC_POWER = 25;

export function detectCharger({ config, custom, fastType, atHome, power }) {
  const version = config.supercharger_version ?? 'v4';
  const supercharger = `supercharger_${version}`;
  if (config.charger && config.charger !== 'auto')
    return parseCharger(config.charger, version) ?? supercharger;

  const fromEntity = parseCharger(custom, version);
  if (fromEntity) return fromEntity;

  const unsure = config.fast_charger === 'third_party' ? 'third_party' : supercharger;
  const type = String(fastType ?? '').toLowerCase();
  if (type === 'tesla') return supercharger;
  if (type === 'chademo') return 'third_party';
  if (type.startsWith('mcsinglewire')) return 'mobile_connector';
  // European Superchargers and third-party ones both report a combo plug.
  if (/combo|ccs/.test(type)) return unsure;
  if (power > DC_POWER) return unsure;
  if (atHome || atHome === undefined) return config.home_charger ?? 'wall_connector';
  return config.ac_charger ?? 'third_party';
}

/** Everything the card needs, in one object. */
export function resolve(hass, config, now = Date.now()) {
  const ids = findEntities(hass, config);
  const get = (role) => stateOf(hass, ids[role]);
  const power = readPower(get('power'));
  const status = readChargingState(get('charging_state'), power);
  const location = get('location');
  const pinned = config.charger && config.charger !== 'auto';
  const charger = detectCharger({
    config,
    custom: stateOf(hass, config.charger_entity)?.state,
    fastType: get('fast_charger_type')?.state,
    atHome: location ? location.state === 'home' : undefined,
    power: power ?? 0,
  });
  return {
    ids,
    configured: Boolean(ids.charging_state || ids.battery || ids.power),
    status,
    charger,
    // The charger stands next to the car while plugged in, or always when asked to.
    showCharger: status !== 'disconnected' || Boolean(pinned && config.always_show_charger),
    battery: numberOf(get('battery')),
    limit: numberOf(get('charge_limit')),
    power,
    energy: numberOf(get('energy_added')),
    energyUnit: get('energy_added')?.attributes?.unit_of_measurement ?? 'kWh',
    minutes: status === 'charging' ? readMinutes(get('time_to_full'), now) : undefined,
  };
}
