# Sound Flux

Sound Flux is an Android music player for listening to audio files stored on your device. It includes playback controls, customizable equalizer settings, and locally saved preferences.

## Features

- Import audio files from your device.
- Play, pause, skip, and seek through tracks.
- Adjust equalizer bands and output gain.
- Choose from six built-in sound profiles.
- Save your library and preferences locally.
- Use a custom dark interface and app icon.

## Download and Install

Download the [Sound Flux APK](./SoundFlux.apk) to an ARM64 Android device running Android 7.0 or later. Open the downloaded file and follow the installation prompts. If Android asks for permission, allow your browser or file manager to install apps from that source.

## Build from Source

Install Node.js, Android Studio, and the Android SDK. Then run:

```sh
cd mobile
npm install
npx expo run:android
```

Sound Flux uses native audio functionality and requires an Android development build. It is not supported in standard Expo Go.

To check the TypeScript sources, run:

```sh
cd mobile
npm run typecheck
```

## License

This project is distributed under the MIT License. See [LICENSE](./LICENSE) for details.
