<div align="center">

# Tesla Charging 3D

**Your Tesla in 3D on the Home Assistant dashboard, plugged into the charger it is really using.**

[![Marketplace and HACS](https://img.shields.io/badge/Marketplace%20%2F%20HACS-custom-41BDF5?logo=homeassistantcommunitystore&logoColor=white)](#install)
[![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2025.1%2B-18BCF2?logo=homeassistant&logoColor=white)](https://www.home-assistant.io/)
[![Validate](https://img.shields.io/github/actions/workflow/status/emanueletech/tesla-charging-3d-card/validate.yml?branch=main&label=validate&logo=githubactions&logoColor=white)](https://github.com/emanueletech/tesla-charging-3d-card/actions/workflows/validate.yml)
[![Release](https://img.shields.io/github/v/tag/emanueletech/tesla-charging-3d-card?label=version&color=9b7bff)](https://github.com/emanueletech/tesla-charging-3d-card/releases)
[![License MIT](https://img.shields.io/badge/license-MIT-43d17a)](LICENSE)
[![Stars](https://img.shields.io/github/stars/emanueletech/tesla-charging-3d-card?color=ffb347&style=flat)](https://github.com/emanueletech/tesla-charging-3d-card/stargazers)

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=emanueletech&repository=tesla-charging-3d-card&category=plugin)

**[Try the live demo](https://emanueletech.github.io/tesla-charging-3d-card/demo/)** · [Install](#install) · [Set it up](#set-it-up) · [Options](#options)

<img src="docs/images/demo.webp" alt="The charge port opens and light runs along the cable: a red Model Y at a Supercharger V4, a white Model 3 at a Wall Connector, a grey Model Y at a third-party charger and a blue Model 3 at a Supercharger V3" width="760">

</div>

## What it does

- It draws your car: **Model Y (2025) or Model 3 (2024)**, picked in the card or found by itself, in the **Standard, Premium or Performance** version.
- When you plug in, the charge port door opens, the right connector goes in and light runs along the cable.
- It draws the charger you are at: **Supercharger V4, V3 or V2, Wall Connector, Mobile Connector, or a third-party charger**. The card can work it out, or you can choose it yourself.
- Not plugged in, it shows the car on its own. Drag to turn it, double-tap to go back.
- Battery, power, energy added, time left and charge limit sit under the car.
- Paint colour, number plate and its country code are yours to set.
- Everything runs in your browser from files on your Home Assistant. The card makes no calls to outside services.

### Six cars

<div align="center">
<img src="docs/images/cars.jpg" alt="The six cars you can choose, each in its own colour: Model Y (2025) in the top row and Model 3 (2024) below, as Standard, Premium and Performance" width="760">
</div>

Each version has its own body parts, lights and standard wheels. All of them have the European charge port and connectors (CCS2 and Type 2).

### Six chargers

<div align="center">
<img src="docs/images/chargers.jpg" alt="The cars at a Supercharger V4, V3 and V2, a Wall Connector, a Mobile Connector and a third-party charger" width="760">
</div>

### Your colour, your plate

<div align="center">
<img src="docs/images/plates.jpg" alt="Rear view of a red Model Y Performance and a blue Model 3 Premium, with a custom text on the number plate" width="760">
</div>

Set them in the card editor, or in YAML:

```yaml
type: custom:tesla-charging-3d-card
paint: [165, 18, 27]
plate: MODEL Y
plate_country: I
```

## Install

1. Press the button above. Or, by hand:
   - Home Assistant 2026.11 or later: **Settings** → **Marketplace** → **Add from link**, and paste `https://github.com/emanueletech/tesla-charging-3d-card`.
   - Earlier versions: HACS → ⋮ → **Custom repositories**, add the same address and pick the category **Dashboard**.
2. Install **Tesla Charging 3D** and reload the browser.
3. Edit a dashboard, **Add card**, and search for *Tesla Charging 3D*.

<details>
<summary>Without the Marketplace or HACS</summary>
<br>

Copy all the files in [`dist`](dist) to `<config>/www/tesla-charging-3d-card/`, then add `/local/tesla-charging-3d-card/tesla-charging-3d-card.js` as a **JavaScript module** in Settings → Dashboards → ⋮ → Resources. The files must stay in the same folder.

</details>

## Set it up

With [Tesla Fleet](https://www.home-assistant.io/integrations/tesla_fleet/), [Teslemetry](https://www.home-assistant.io/integrations/teslemetry/) or [Tessie](https://www.home-assistant.io/integrations/tessie/) the card finds your car by itself:

```yaml
type: custom:tesla-charging-3d-card
```

Some of the sensors it reads can be disabled in those integrations. If a figure is missing, look for it among the disabled entities of the car and enable it.

With any other integration (TeslaMate over MQTT, Tesla Custom, your own templates) list the entities. Only the charging state is really needed. The names below are typical of TeslaMate, use yours:

```yaml
type: custom:tesla-charging-3d-card
name: Model Y
model: model_y
trim: premium
entities:
  charging_state: sensor.tesla_charging_state
  battery: sensor.tesla_battery
  power: sensor.tesla_charger_power
  energy_added: sensor.tesla_energy_added
  time_to_full: sensor.tesla_charging_time_remaining
  charge_limit: sensor.tesla_charge_limit
  location: device_tracker.tesla
```

### Choosing the charger

Set `charger` to always show the same one:

```yaml
type: custom:tesla-charging-3d-card
charger: supercharger_v3
```

With `charger: auto` the card decides in this order:

1. The state of `charger_entity`, if you set one. Any text such as `Supercharger V3`, `Wall Connector` or `Third-party` works.
2. The fast charger type reported by the car.
3. Above 25 kW, a fast charger: `fast_charger` says which kind to draw.
4. At home, `home_charger`. Elsewhere, `ac_charger`.

Two things the car does not tell Home Assistant:

- **V4, V3 or V2.** The card draws the version in `supercharger_version`. Set it to the one you use most.
- **Tesla or not, on CCS.** European Superchargers and third-party stations can report the same plug type. If that matters to you, make a template sensor that knows your usual stations and pass it as `charger_entity`.

<details>
<summary>Example of a sensor for <code>charger_entity</code></summary>
<br>

```yaml
template:
  - sensor:
      - name: Tesla charger
        state: >
          {% set power = states('sensor.tesla_charger_power') | float(0) %}
          {% if is_state('device_tracker.tesla', 'home') %}
            Wall Connector
          {% elif is_state('device_tracker.tesla', 'My usual Supercharger') %}
            Supercharger V4
          {% elif power > 25 %}
            Third-party
          {% else %}
            unknown
          {% endif %}
```

`My usual Supercharger` is a zone created in Settings → Areas & zones.

</details>

### Options

All of these are in the visual editor too.

| Option | Default | What it does |
|---|---|---|
| `name` | name of the car | Title of the card |
| `device` | first car found | The car, when you have more than one |
| `model` | `auto` | Car to draw: `model_y`, `model_3`. `auto` asks the integration and falls back to the Model Y |
| `trim` | `auto` | Version of the car: `standard`, `premium`, `performance`. `auto` is the Premium, unless the integration names another version |
| `charger` | `auto` | `auto`, `supercharger_v4`, `supercharger_v3`, `supercharger_v2`, `wall_connector`, `mobile_connector`, `third_party` |
| `supercharger_version` | `v4` | Version drawn when the charger is a Supercharger: `v4`, `v3`, `v2` |
| `home_charger` | `wall_connector` | Charger drawn at home: `wall_connector`, `mobile_connector`, `third_party` |
| `fast_charger` | `supercharger` | Fast charger of unknown brand: `supercharger`, `third_party` |
| `ac_charger` | `third_party` | Slow charger away from home |
| `charger_entity` | | Entity whose state names the charger |
| `always_show_charger` | `false` | Keep the chosen charger next to the car when it is not plugged in |
| `paint` | dark grey | Paint colour as `[r, g, b]` |
| `plate` | blank | Text on the number plates, front and rear |
| `plate_country` | blank | Country code on the blue band of the plate, such as `I`, `D` or `F` |
| `height` | `320` | Height of the 3D view in pixels |
| `show_stats` | `true` | Figures under the car |
| `zoom` | `false` | Zoom with the wheel or two fingers |
| `entities` | from the car | Entities chosen by hand, see above |
| `model_url` | | Your own `.glb`, with the same node and material names as the ones in [`dist`](dist). `model` still says where the charge port is |

The card speaks English and Italian, following the language of your Home Assistant profile. Other languages are welcome: they are one block of text in [`src/i18n.js`](src/i18n.js).

## Good to know

- The first load fetches 2.5 to 4 MB, depending on the car, then the browser keeps it. The 3D part is only loaded on dashboards that contain the card.
- The view stops drawing when nothing moves and when it is off screen. With *reduce motion* turned on in the system, it skips the animations.
- It needs WebGL 2. Very old wall tablets may struggle.

## Development

```bash
npm install
npm test
npm run dev     # rebuilds on change and serves the demo page with made-up values
npm run build   # writes dist/
```

`src/resolve.js` decides what to show, `src/card.js` is the card and its editor, `src/scene.js` the 3D view, `src/chargers.js` and `src/port.js` the geometry, all generated in code.

## License

[MIT](LICENSE) for the code and for the 3D models, all made for this project. It bundles [three.js](https://threejs.org), see [NOTICE.md](NOTICE.md).

This is an independent project, not affiliated with or endorsed by Tesla, Inc. Tesla, Model Y, Model 3, Supercharger and Wall Connector are trademarks of Tesla, Inc., used here only to say what the card shows.
