# Sound Flux

Sound Flux is an Android music player for listening to audio files stored on your device. It includes playback controls, customizable equalizer settings, and locally saved preferences.

## Features

- Import audio files from your device.
- Play, pause, skip, and seek through tracks.
- Adjust equalizer bands and output gain.
- Choose from six built-in sound profiles.
- Open Android internet, Bluetooth, volume, and sound settings from the in-app controls page.
- Save your library and preferences locally.
- Use a custom dark interface and app icon.

The equalizer and output gain only affect audio played inside Sound Flux. They
do not control Android's device volume or process audio from other apps such as
YouTube or Spotify. System-wide audio effects depend on Android and the phone
manufacturer; Sound Flux does not use root access or modify device audio
settings.

## Download and Install

The [APK in this repository](./SoundFlux.apk) is signed with Android's shared debug key and is not a trusted production release. Do not use it as a secure update source. A production APK should be built and signed with a private release key; never commit the keystore or its passwords to GitHub.

## Build from Source

Install Node.js, Android Studio, and the Android SDK. Then run:

```sh
cd mobile
npm install
npx expo run:android
```

Sound Flux uses native audio functionality and requires an Android development build. It is not supported in standard Expo Go.

Imported tracks and preferences are stored locally. Android backup is disabled for the app. A production release must use a private signing key kept outside the repository; because it uses a different signing key, installing it over a debug-key-signed APK requires uninstalling the old app first.

To check the TypeScript sources, run:

```sh
cd mobile
npm run typecheck
```

## License

This project is distributed under the MIT License. See [LICENSE](./LICENSE) for details.
