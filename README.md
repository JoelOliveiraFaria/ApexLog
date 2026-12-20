# ApexLog

ApexLog turns a motorcycle's OBD-II port into a trip logger. Pair a Bluetooth ELM327 adapter with the Android app, ride, and ApexLog records RPM, speed, throttle position, and engine temperature for the whole trip. Everything runs on the phone: no server, no account, no internet.

## How it works

1. **Pair** — the app connects to an ELM327 BLE adapter plugged into the motorcycle's OBD-II port.
2. **Ride** — while recording, it polls the bike's PIDs (RPM, speed, throttle, coolant temp) roughly every 150ms. An Android foreground service keeps polling alive even with the screen locked, and samples are written to the phone's SQLite database in batches every second, so a killed app loses at most about one second of data.
3. **Finish** — ending the trip computes distance, max/average speed, max RPM and max engine temperature from the recorded samples. A failed PID read is stored as `null` (never `0`) and ignored by the statistics.
4. **Recover** — a trip left open because the app was killed is closed automatically on the next launch, using the last recorded sample as its end.

Motorcycles (make, model, year, nickname) are stored locally; the CFMOTO 450 SR is created on first launch.

## Architecture

Everything lives in `mobile/` (Expo / React Native, TypeScript):

- `src/ble/` — ELM327 BLE client (characteristic discovery, one command at a time, timeouts)
- `src/obd/` — PID definitions and response parsers
- `src/hooks/useObdTelemetry.ts` — polling loop and foreground service
- `src/recording/TripRecorder.ts` — buffers samples and writes them to SQLite every second
- `src/db/` — SQLite connection and the schema, created from scratch on first launch (no migrations)
- `src/data/` — repositories (trips, motorcycles, settings)
- `src/domain/tripStats.ts` — pure trip statistics, unit tested

## Prerequisites

- [Node.js](https://nodejs.org/) (18+) and npm
- Android Studio / Android SDK, to build the development client (`expo-sqlite` and `react-native-ble-plx` are native modules, so Expo Go is not enough)
- A physical ELM327 Bluetooth OBD-II adapter (developed against the Vgate iCar Pro BLE), to log real telemetry from a motorcycle

## Getting started

```bash
cd mobile
npm install
npm run android   # builds and installs on a USB-connected device
```

Bluetooth features require a physical device. Run the tests and the type check with:

```bash
npm test
npx tsc --noEmit
```

## Roadmap

See `ApexLog - Plano de implementação.docx`. Phases 1 (local storage, no API) and 2 (automatic adapter connection) are done. Phase 3 (automatic trip recording) is implemented and waiting for an on-bike test; next are the final screens and release APK, and then the in-bike dashboard projection.

## Tech stack

| Layer  | Stack |
|--------|-------|
| Mobile | Expo, React Native, TypeScript, react-native-ble-plx, react-native-background-actions, expo-sqlite |
| Tests  | Jest, babel-preset-expo |
