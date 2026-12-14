# Telegraf — Tasmota MQTT → Influx

Persists Tasmota power and LWT events from the Aedes broker in `ws-server` into InfluxDB on `rata`.

## Schema

| Measurement | Tags | Field |
|-------------|------|-------|
| `tasmota_event` | `device` (`main-pump`, `valvula-tanque`, …), `event` (`power` \| `lwt`) | `state` int `0`/`1` |

| MQTT topic | `event` | `state` |
|------------|---------|---------|
| `stat/<topic>/POWER` | `power` | `ON`→1, `OFF`→0 |
| `tele/<topic>/LWT` | `lwt` | `Online`→1, `Offline`→0 |

Same Influx org/bucket as `cultivo` (ESP32 / water-level API). Measurement name is separate so existing queries stay unchanged.

## Files

| Path | Role |
|------|------|
| `telegraf.conf` | MQTT consumer + starlark normalize + Influx v2 output |
| `telegraf.env.example` | Template for `/etc/telegraf/telegraf.env` (secrets) |
| `telegraf-autoponico.service` | systemd unit (runs config from git clone) |

## Install on rata

See **[agent/infrastructure.md](../agent/infrastructure.md)** (Telegraf section). Summary:

1. Install Telegraf (binary tarball or InfluxData apt — see [agent/infrastructure.md](../agent/infrastructure.md)).
2. Create `/etc/telegraf/telegraf.env` from `telegraf.env.example` with real org/bucket/token (**write** access to the bucket).
3. Install the systemd unit (`ExecStart` → `/usr/local/bin/telegraf`); enable + start.
4. Toggle a plug; query `_measurement == "tasmota_event"`.

Config lives in `/root/autoponico/telegraf/` — after `git pull`, `systemctl restart telegraf-autoponico`.
