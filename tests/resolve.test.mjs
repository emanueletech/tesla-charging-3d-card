import test from 'node:test';
import assert from 'node:assert/strict';
import {
  carModel,
  carTrim,
  plateText,
  detectCharger,
  findEntities,
  parseCharger,
  readChargingState,
  readMinutes,
  resolve,
} from '../src/resolve.js';

const detect = (config, seen = {}) => detectCharger({ config, power: 0, ...seen });

const fleet = (states, platform = 'tesla_fleet') => {
  const entity = (entity_id, translation_key, device_id = 'car') => ({
    entity_id,
    translation_key,
    device_id,
    platform,
  });
  return {
    entities: Object.fromEntries(
      [
        entity('sensor.site_power', 'wall_connector_power', 'site'),
        entity('switch.car_charge', 'charge_state_charging_state'),
        entity('sensor.car_charging', 'charge_state_charging_state'),
        entity(
          'sensor.car_battery',
          platform === 'tessie' ? 'charge_state_usable_battery_level' : 'charge_state_battery_level',
        ),
        entity('sensor.car_power', 'charge_state_charger_power'),
        entity('number.car_limit', 'charge_state_charge_limit_soc'),
        entity('sensor.car_fast', 'charge_state_fast_charger_type'),
        entity('device_tracker.car', 'location'),
      ].map((e) => [e.entity_id, e]),
    ),
    states: Object.fromEntries(
      Object.entries(states).map(([id, state]) => [id, { state: String(state), attributes: {} }]),
    ),
  };
};

test('a pinned charger always wins', () => {
  assert.equal(
    detect({ charger: 'supercharger_v3' }, { atHome: true, fastType: 'Tesla' }),
    'supercharger_v3',
  );
});

test('automatic choice', () => {
  assert.equal(detect({}, { fastType: 'Tesla', atHome: false, power: 150 }), 'supercharger_v4');
  assert.equal(detect({ supercharger_version: 'v3' }, { fastType: 'Tesla' }), 'supercharger_v3');
  assert.equal(detect({}, { fastType: 'Combo', atHome: false }), 'supercharger_v4');
  assert.equal(detect({ fast_charger: 'third_party' }, { fastType: 'Combo', atHome: false }), 'third_party');
  assert.equal(detect({}, { fastType: 'CHAdeMO', atHome: false }), 'third_party');
  assert.equal(detect({}, { fastType: 'MCSingleWireCAN', atHome: true }), 'mobile_connector');
  assert.equal(detect({}, { fastType: '<invalid>', atHome: true, power: 11 }), 'wall_connector');
  assert.equal(
    detect({ home_charger: 'mobile_connector' }, { atHome: true, power: 2.3 }),
    'mobile_connector',
  );
  assert.equal(detect({}, { atHome: false, power: 11 }), 'third_party');
  assert.equal(detect({}, { atHome: false, power: 90 }), 'supercharger_v4');
});

test('an entity can name the charger', () => {
  assert.equal(detect({}, { custom: 'Supercharger V3', atHome: true }), 'supercharger_v3');
  assert.equal(detect({}, { custom: 'none', atHome: true }), 'wall_connector');
  assert.equal(parseCharger('Wall Connector'), 'wall_connector');
  assert.equal(parseCharger('Colonnina'), 'third_party');
  assert.equal(parseCharger('Nessuno'), undefined);
  assert.equal(parseCharger('Supercharger', 'v2'), 'supercharger_v2');
});

test('finds the car, not the energy site', () => {
  for (const platform of ['tesla_fleet', 'teslemetry', 'tessie']) {
    const ids = findEntities(fleet({}, platform), {});
    assert.equal(ids.charging_state, 'sensor.car_charging');
    assert.equal(ids.battery, 'sensor.car_battery');
    assert.equal(ids.charge_limit, 'number.car_limit');
    assert.equal(ids.time_to_full, undefined);
  }
});

test('entities chosen by hand replace the ones found', () => {
  const hass = fleet({});
  assert.equal(findEntities(hass, { entities: { battery: 'sensor.mine' } }).power, undefined);
  const both = findEntities(hass, { device: 'car', entities: { battery: 'sensor.mine' } });
  assert.deepEqual([both.battery, both.power], ['sensor.mine', 'sensor.car_power']);
});

test('unavailable entities leave the card quiet', () => {
  const data = resolve(fleet({ 'sensor.car_charging': 'unavailable', 'sensor.car_battery': 'unknown' }), {});
  assert.equal(data.status, 'disconnected');
  assert.equal(data.battery, undefined);
  assert.equal(data.showCharger, false);
});

test('charging states of the different integrations', () => {
  const read = (state) => readChargingState({ state });
  assert.equal(read('charging'), 'charging');
  assert.equal(read('Charging'), 'charging');
  assert.equal(read('NoPower'), 'connected');
  assert.equal(read('stopped'), 'connected');
  assert.equal(read('Complete'), 'complete');
  assert.equal(read('disconnected'), 'disconnected');
  assert.equal(readChargingState(undefined, 7), 'charging');
});

test('time left from timestamps and durations', () => {
  const now = Date.parse('2026-01-01T10:00:00Z');
  const read = (state, attributes = {}) => readMinutes({ state, attributes }, now);
  assert.equal(read('2026-01-01T10:45:00+00:00', { device_class: 'timestamp' }), 45);
  assert.equal(read('2026-01-01T09:00:00+00:00'), undefined);
  assert.equal(read('1.5', { unit_of_measurement: 'h' }), 90);
  assert.equal(read('25', { unit_of_measurement: 'min' }), 25);
});

test('the car model comes from the configuration, then from the device', () => {
  const hass = {
    entities: fleet({}).entities,
    devices: { car: { model: 'Model 3' }, other: { model: 'Model Y' }, old: { model: null } },
  };
  assert.equal(carModel(hass, {}), 'model_3');
  assert.equal(carModel(hass, { model: 'auto', device: 'other' }), 'model_y');
  assert.equal(carModel(hass, { model: 'model_y' }), 'model_y');
  assert.equal(carModel(hass, { model: 'model_3', device: 'other' }), 'model_3');
  assert.equal(carModel(hass, { device: 'old' }), 'model_y');
  assert.equal(carModel({ entities: {} }, {}), 'model_y');
  assert.equal(carModel(undefined, {}), 'model_y');
});

test('the version comes from the configuration, then from the device, else it is the Premium', () => {
  const hass = {
    entities: fleet({}).entities,
    devices: { car: { model: 'Model 3 Performance' }, other: { model: 'Model Y' }, old: { model: null } },
  };
  assert.equal(carTrim(hass, {}), 'performance');
  assert.equal(carTrim(hass, { trim: 'auto', device: 'other' }), 'premium');
  assert.equal(carTrim(hass, { trim: 'standard' }), 'standard');
  assert.equal(carTrim(hass, { device: 'old' }), 'premium');
  assert.equal(carTrim(undefined, {}), 'premium');
});

test('the plate text is cleaned up, whatever the configuration holds', () => {
  assert.deepEqual(plateText({}), ['', '']);
  assert.deepEqual(plateText(undefined), ['', '']);
  assert.deepEqual(plateText({ plate: ' ha 000 ha ', plate_country: 'i' }), ['HA 000 HA', 'I']);
  assert.deepEqual(plateText({ plate: 1234, plate_country: null }), ['1234', '']);
  assert.equal(plateText({ plate: 'A LONG TEXT ON THE PLATE' })[0].length, 12);
});
