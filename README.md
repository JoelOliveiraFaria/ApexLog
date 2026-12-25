# ApexLog

ApexLog turns a motorcycle's OBD-II port into a trip logger. Pair a Bluetooth ELM327 adapter with the Android app, ride, and ApexLog records RPM, speed, throttle position and engine temperature for the whole trip, plus the route if GPS is on. Everything runs on the phone: no server, no account, no internet (the street map under a route is the one optional exception).

## How it works

1. **Connect.** The app connects by itself to an ELM327 BLE adapter plugged into the motorcycle's OBD-II port. The first time you pick the adapter from a list; after that it reconnects on its own, with growing waits (1 s, 2 s, 5 s, 10 s), and notices when the ignition is off.
2. **Ride.** A trip starts by itself when the speed stays above 5 km/h for 3 s, and ends when the bike stops answering for 10 s or Bluetooth is lost for 3 min (all three are adjustable). While recording, the app polls RPM, speed, throttle and coolant temperature every ~150 ms and, when GPS is on, stores the position with each reading. An Android foreground service keeps this alive with the screen locked, and samples are written to the phone's SQLite database every second, so a killed app loses at most about a second of data.
3. **Finish.** Ending a trip computes distance, max and average speed, max RPM and max engine temperature. A failed PID read is stored as `null` (never `0`) and ignored by the statistics. Automatic trips shorter than 1 min or 200 m are discarded.
4. **Review.** Each trip has its figures, charts (speed, RPM, throttle, temperature), a route map and a CSV export. A saved trip can also be replayed on the live screen.
5. **Recover.** A trip left open because the app was killed is closed on the next launch, using the last recorded sample as its end.

## Screens

Three tabs in a floating glass bar:

- **Ao vivo (live).** Speed inside an RPM ring, throttle, engine temperature, recording state and a manual start/stop button. When there is no connection it shows what to do next (grant permissions, turn Bluetooth on, choose the adapter).
- **Viagens (trips).** The list of trips, and a detail page with the figures, the charts, the route map, CSV export, replay and delete.
- **Definições (settings).** Active motorcycle, saved adapter, automatic recording thresholds, GPS and map options, units (metric or imperial) and theme (light or dark).

The route is always drawn from the GPS points. With the "Ruas e percurso" option it is shown on Google Maps; tapping the map opens it full screen with zoom. In a build without a Google Maps key, OpenStreetMap tiles (cached on the phone for 30 days) are drawn under the route instead, without zoom. Either service sees which area you are looking at, so streets can be switched off. GPS is only used while a trip is being recorded, and recorded trips are stored only on the phone.

## Architecture

Everything lives in `app/` (Expo / React Native, TypeScript). The folder name is deliberately short: on Windows the C++ build of some native modules fails when the project path is too long (the `ninja` limit is 260 characters).

- `src/ble/` — ELM327 client, the connection state machine with reconnection, permissions
- `src/obd/` — PID definitions and response parsers
- `src/hooks/` — `useObdTelemetry` (polling, GPS, automatic start and stop, foreground service) and `useTripReplay`
- `src/recording/` — `TripRecorder` (buffers samples, writes them every second) and the automatic start and stop rules
- `src/db/`, `src/data/` — SQLite schema (created from scratch, no migrations) and repositories
- `src/domain/` — pure, unit-tested logic: trip statistics, chart downsampling, route extraction, map projection and tiles, units, CSV, settings
- `src/screens/`, `src/components/`, `src/navigation/` — the UI
- `src/theme.ts` — the design tokens (colours, fonts, scale, spacing, radii); no component carries a literal colour or font
- `plugins/` — Expo config plugins for the foreground service type and release signing

Styles live in a `*.styles.ts` file next to each component, never inline.

## Prerequisites

- [Node.js](https://nodejs.org/) (18+) and npm
- Android Studio with the Android SDK. Set `ANDROID_HOME` to the SDK and `JAVA_HOME` to **JDK 17 or 21** (the JDK bundled with Android Studio works). A newer JDK such as 26 breaks the Android Gradle Plugin.
- A physical Android device (the app uses Bluetooth, which Expo Go and emulators do not provide), and an ELM327 BLE adapter (developed against the Vgate iCar Pro BLE)

## Getting started

```bash
cd app
npm install
npm run android   # builds and installs on a USB-connected device
```

Run the tests and the type check with:

```bash
npm test
npx tsc --noEmit
```

## Google Maps key (optional)

Create an API key in Google Cloud with **Maps SDK for Android** enabled, restrict it to that API and to the package `com.joelfaria.apexlog` with the SHA-1 of your signing certificate, and put it in `app/.env` (ignored by Git):

```properties
GOOGLE_MAPS_API_KEY=...
```

Run `npx expo prebuild --platform android` and rebuild after adding or changing it.

## Release APK

```bash
cd app
npx expo prebuild --clean --platform android
npx expo run:android --variant release    # or: cd android && ./gradlew app:assembleRelease
```

The APK is written to `app/android/app/build/outputs/apk/release/app-release.apk`. It is signed with your own keystore when these Gradle properties are set in `~/.gradle/gradle.properties` (outside the repository), and with the debug key otherwise:

```properties
APEXLOG_KEYSTORE_PATH=C:/path/to/apexlog-release.keystore
APEXLOG_KEYSTORE_PASSWORD=...
APEXLOG_KEY_ALIAS=apexlog
APEXLOG_KEY_PASSWORD=...
```

Create the keystore once with `keytool -genkeypair -v -keystore apexlog-release.keystore -alias apexlog -keyalg RSA -keysize 2048 -validity 10000`, and keep it (and its passwords) somewhere safe: without it you cannot publish updates over an installed release build.

## Roadmap

See `ApexLog - Plano de implementação.docx`. The standalone app (phases 1 to 4: local storage, automatic connection, automatic recording, tabs, charts, export, settings) has been tested on the bike. The glass redesign and the GPS route map are built and waiting for an on-bike test. Next is the in-bike dashboard projection (phase 5 onwards).

## Tech stack

| Layer  | Stack |
|--------|-------|
| Mobile | Expo, React Native, TypeScript, react-native-ble-plx, react-native-background-actions, expo-sqlite, expo-location, expo-blur, react-native-svg |
| Type   | Manrope (loaded per weight) |
| Tests  | Jest, babel-preset-expo |
