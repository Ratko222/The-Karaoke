# Karaoke Maker

Make lyric videos and karaoke videos from your songs: find the lyrics and their timing, time every word,
remove the vocals, pick a look, and save the video. Everything runs on your own device.

**Open it:** https://ratko222.github.io/The-Karaoke/

## Get the app

Download the latest files from [Releases](../../releases):

| | File | Notes |
|---|---|---|
| Android | `Karaoke-Maker-android.apk` | Open it on the phone and allow installing from your browser once. Uses the phone's Chrome, so everything works as in Chrome. |
| Windows | `.exe` | Windows may say "unknown publisher" the first time: More info → Run anyway. |
| Mac | `.dmg` | `arm64` for Apple-chip Macs, `x64` for Intel. The first time, right-click the app → Open. |
| Linux | `.AppImage` | Make it executable, then run it. |

You can also install the website itself: the install icon in Chrome or Edge's address bar, or Share → Add to Home Screen on iPhone.

## What's in here

| Folder | |
|---|---|
| `src/` | The app. `python3 src/build_web.py site` builds the website (`npm i -g terser` first to make it smaller). |
| `desktop/` | The Windows, Mac and Linux app (Electron). It serves the website's files on your computer only. |
| `android/` | The Android app (a Trusted Web Activity that opens the website in Chrome, full-screen). |
| `assetlinks/` | The file that lets the Android app open without an address bar (see below). |
| `.github/workflows/` | `website.yml` publishes the site on every change to `src/`; `apps.yml` builds the apps: Actions → Apps → Run workflow, or a commit whose message contains `[build]`. |

### Android without an address bar

Android only hides the address bar when the website proves it belongs to the app, with
`https://ratko222.github.io/.well-known/assetlinks.json`. That address belongs to a repository named
`ratko222.github.io`: put the `assetlinks/.well-known` folder there (with a `.nojekyll` file next to it) and turn on Pages for it.

## Credits

Vocal separation: Spleeter by Deezer (MIT) and Kim Vocal 2 (UVR community). Instrument split: Demucs v4 by Meta (MIT).
Speech: Whisper by OpenAI (MIT). Word timing: wav2vec2 by Meta (Apache 2.0). Duet voices: WeSpeaker (CC BY 4.0).
Beats: Beat This! by JKU Linz (MIT). Runtimes: ONNX Runtime Web (MIT), Transformers.js (Apache 2.0). Lyrics and timings: LRCLIB.
