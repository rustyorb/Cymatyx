<p align="center"><img src="docs/readme/hero.webp" alt="Cymatyx biofeedback instrument. The console shows its resonance field beside the optical camera input." width="100%"></p>
<p align="center"><em>A rhythm you can hear, a signal you can watch.</em></p>
<p align="center">A desktop-browser instrument for exploring pulse, stereo sound and paced motion.<br>Track your face, tune the carrier and beat, and follow the visual field alongside the audio.<br>Camera processing and the default speech models run locally.</p>
<p align="center">
<img src="https://img.shields.io/badge/sensor-webcam%20rPPG-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="sensor: webcam rPPG">
<img src="https://img.shields.io/badge/audio-binaural%20%2B%20isochronic-ea79ad?style=for-the-badge&amp;labelColor=19161e" alt="audio: binaural + isochronic">
<img src="https://img.shields.io/badge/voice-Kokoro%20%2B%20Whisper-ffa66b?style=for-the-badge&amp;labelColor=19161e" alt="voice: Kokoro + Whisper">
<img src="https://img.shields.io/badge/unit%20tests-119%20passing-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="unit tests: 119 passing">
</p>
<p align="center"><a href="#open-the-instrument">Open</a> · <a href="#watch-the-field-change">Watch</a> · <a href="#how-it-works">Signal path</a> · <a href="#a-look-around">Tour</a> · <a href="#your-first-session">First session</a> · <a href="#inside-the-instrument">Features</a> · <a href="#questions">Questions</a> · <a href="#for-tinkerers">Tinkerers</a></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Open the instrument

1. Install Node.js 20.19+ or 22.12+ and Python 3.10–3.12.
2. From the project directory, run:

```sh
npm install
npm run dev
```

3. Open [localhost:3000](http://localhost:3000) in Chrome or Edge. The first installation downloads the local speech models.

<details>
<summary><b>Speech installation and network access</b></summary>

Set `CYMATYX_PYTHON` to your Python executable if setup cannot find it. Run `npm run speech:install` to retry. Speech models live in `.speech/`. Starting camera tracking also requires access to the MediaPipe model and WASM assets.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Watch the field change

<p align="center"><img src="docs/readme/timelapse.gif" alt="The actual resonance preview changes shape as the carrier is tuned from 200 to 560 Hz." width="100%"></p>

<p align="center"><sub>The capture script enters successive carrier values in the running app. Each frame shows the resulting preview with its carrier value captioned below. Audio and camera capture are off during this tuning demonstration.</sub></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## How it works

<p align="center"><img src="docs/readme/flow.svg" alt="The webcam feeds the pulse engine, the signal monitor displays the measurement, and session rules drive the stereo synth and audio-paced visuals." width="100%"></p>

The camera measures color changes in three skin regions. The session rules read available measurements and adjust audio parameters. The visual output takes its pace from the audio clock. Before a session starts, the captured console reads:

```text
Camera offline
Static preview · visuals off
```

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## A look around

<table>
<tr>
<td width="50%"><img src="docs/readme/camera.png" alt="Session input with camera status, pulse comparison and breathing controls"><br><sub><b>Session input.</b> At rest the camera says offline. During acquisition this tile carries the face overlay, sampled skin regions and tracking feedback.</sub></td>
<td width="50%"><img src="docs/readme/controls.png" alt="Carrier, beat and synth volume controls"><br><sub><b>Synth tuning.</b> Set frequencies with the knobs or enter Hz directly. Resume adaptive tuning returns the frequencies to session control.</sub></td>
</tr><tr>
<td><img src="docs/readme/channels.png" alt="Ambient channel faders and stereo output meters"><br><sub><b>Soundscape mixer.</b> Balance the ambient channels, set their master level, or solo the synth. The output meters show the instrument’s stereo peaks.</sub></td>
<td><img src="docs/readme/configuration.png" alt="Settings for camera, signal method, voice, chat model and coaching"><br><sub><b>Settings.</b> Preview a webcam, select the pulse extraction method, test speech and configure a chat provider.</sub></td>
</tr></table>

<p align="center"><sub>Captured in Chrome at 1.5× display scale with the session idle. The camera was offline during capture.</sub></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Your first session

1. Open **Settings** and enable the camera preview. Grant browser permission, choose your webcam, and check framing. For access from another device, use HTTPS.
2. On **Instrument**, select Relaxation, Focus, or Energy. Put on stereo headphones and press **Start**. The camera view shows the forehead and cheek sampling regions when face tracking is available.
3. Watch the signal monitor for pulse acquisition. Heart rate, RMSSD, and coherence appear as their measurement windows fill and the signal passes quality checks. An unavailable reading appears as `--`. Face tracking can succeed before a pulse estimate is available.
4. Use **Synth tuning** to change carrier frequency, beat frequency, or volume. **Resume adaptive tuning** returns manual frequency overrides to session control. The soundscape mixer adds ambient layers, and the timeline lets you inspect current and saved runs.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Inside the instrument

<details open>
<summary><b>Optical pulse acquisition</b></summary>

The worker keeps up to 240 timestamped samples per region. At 30 fps this covers about eight seconds. The first 90 samples give the engine enough data to start testing candidates.

| Stage | What the engine does |
|---|---|
| Extract | GREEN uses the green-channel trace. CHROM and POS combine color channels to reduce changes shared across channels. You can select a method in Settings or leave AUTO enabled. |
| Fuse regions | The engine scores the forehead and each cheek separately. It discards regions below half the strongest regional SQI and weights the remaining traces by quality. |
| Estimate frequency | Frame timestamps determine the effective sample rate. The engine scans 45–180 BPM and refines the spectral peak between bins. AUTO favors the current method until a rival clears its switching margin. |
| Lock | At least two regional peaks must agree with the fused peak within 5 BPM. The recent 60-frame history must contain 45 gated estimates spanning at most 8 BPM and supporting the current estimate. Weak, disagreeing and settling signals have distinct acquisition states. |
| Estimate variability | The engine interpolates pulse maxima between frames to estimate beat intervals and RMSSD. A beat tracker reconciles overlapping windows. |
| Score coherence | At least 15 RR samples spanning 20 seconds are required. The worker resamples the interval series at 4 Hz and measures the share of power around its dominant frequency between approximately 0.033 and 0.4 Hz. |
| Recover | A gap longer than one second resets the analysis window. Missing measurements render as `--`. |

[Engine implementation](src/engine/engine.ts) · [Coherence calculation](src/engine/coherence.ts) · [Synthetic-signal tests](tests/engine/)

</details>

<details>
<summary><b>Adaptive sound and manual tuning</b></summary>

Relaxation starts at a 7.83 Hz beat, Focus at 14 Hz, and Energy at 18 Hz. Rules adjust targets on a 500 ms tick as readings become available. Manual frequency overrides take precedence until you select **Resume adaptive tuning**.

The audio worklet generates three stereo layers with carrier multipliers of 1, 1.5, and 2. Each right-channel frequency equals its left-channel frequency plus the selected beat. A sinusoidal amplitude envelope pulses at the beat rate. At a 200 Hz carrier and an 8 Hz beat the three stereo pairs are 200/208, 300/308, and 400/408 Hz. Rain, ocean, wind, and brown noise have independent mixer levels.

</details>

<details>
<summary><b>Four visual methods</b></summary>

On **Instrument → Visual entrainment**, choose Resonance field, Bilateral sweep, Radial expansion, or Orbital pursuit. Toggle **Visuals on** before or during a session. The resonance field shows a static preview at rest. Its simulated geometry responds to carrier frequency, and its motion uses the audio clock. The pulse waveform and pulse spectrum display camera measurements separately.

**Beats per visual cycle** controls the pacing. At an 8 Hz audio beat and 16 beats per cycle, one visual cycle takes two seconds. Switching patterns or disabling visuals leaves the session running.

</details>

<details>
<summary><b>Conversation and automatic coaching</b></summary>

Kokoro Heart provides local speech output. **Talk to Cymatyx** starts microphone recording, and **Finish speaking** sends that turn to the local faster-whisper service. Typed questions also work.

In **Settings**, choose fixed local responses or enable **LLM**. For OpenAI, Anthropic, OpenRouter, or NanoGPT, select the provider, enter an API key, choose **Save key & load models**, and pick the **Default model**. A local or custom OpenAI-compatible server can also supply a model.

When you select a cloud model, your chat request can include the transcript, recent turns, and session readings. The camera frames are processed in the browser. Keep the local `.speech/` directory private.

Automatic coaching responds to session events and periodic check-ins. Its validator checks generated coaching lines against a word limit, excluded claims and the numbers available in the session. A rejected line falls back to a local template. The synth ducks to 35% of its session gain while the coach speaks.

</details>

<details>
<summary><b>Calibration and session history</b></summary>

A first pulse reading starts 30 seconds of guided calibration. At least five BPM readings are needed for an RSA baseline. During the active session, Cymatyx records available readings and computes summaries. Saved runs are stored locally with Dexie in browser IndexedDB and can be inspected from the timeline.

</details>

<details>
<summary><b>Practical limits</b></summary>

Motion, lighting, and webcam timing affect optical pulse estimates. Coherence here is a score derived from pulse intervals. Cymatyx has no EEG input to measure a neurological response. Cloud chat and local speech require the app server when deploying the built frontend.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Questions

<details>
<summary><b>Why can I see my face but still have no BPM?</b></summary>

The tracker can locate skin before the engine has enough consistent color samples for a pulse estimate. Check the forehead and cheek overlays, lighting, and acquisition message. HRV and coherence need a longer beat history.

</details>

<details>
<summary><b>Can the coach hear my pulse?</b></summary>

The pulse signal comes from video. The microphone records a question when you use Talk to Cymatyx.

</details>

<details>
<summary><b>What does the visual frequency mean?</b></summary>

At an 8 Hz beat with 16 beats per cycle, the animation completes a cycle every two seconds. Its rate describes the stimulus on screen. Cymatyx has no EEG input.

</details>

<details>
<summary><b>What leaves my machine?</b></summary>

The browser processes camera frames. Local Whisper transcribes microphone turns and local Kokoro synthesizes replies. Selecting a cloud chat provider sends it the prompt and relevant session context.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## For tinkerers

| Instrument detail | Current implementation |
|---|---|
| Optical input | Forehead and both cheeks, timestamped RGB samples |
| Pulse extraction | GREEN, CHROM and POS, plus AUTO selection |
| Analysis window | Up to 240 frames; analysis starts at 90 samples and publication also requires a stable candidate |
| Calibration | 30 seconds; at least five BPM readings for an RSA baseline |
| Rules | Goal-based modulation on a 500 ms tick |
| Verification | 119 passing unit tests; three Playwright scenarios cover session lifecycle, provider checks, and dictated conversation |

```sh
npm test
npm run build
npm run preview
```

For browser tests, run `npx playwright install chromium` and then `npm run test:e2e`. The Vite development and preview servers include the local speech and provider endpoints. A static-only deployment needs corresponding backend services for those features.

Rebuild the README captures with `npm run build` followed by `node tools/capture-readme.mjs`. The script uses Chrome, Playwright and Python with Pillow. It captures the console directly from the production build.

[Session orchestration](src/session/orchestrate.ts) · [Synth processor](src/synth/worklet.ts) · [Visual methods](src/ui/instruments/VisualEntrainment.tsx) · [Original design notes](docs/superpowers/specs/2026-09-04-cymatyx-v2-design.md)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Credits

The hero, tour and animation show the Cymatyx interface. The divider and signal-path illustration are repository artwork. The CSS requests Barlow and IBM Plex Mono with system fallbacks. MediaPipe supplies face landmarks, faster-whisper transcribes spoken questions, and Kokoro voices the replies.

<p align="center"><sub>Follow the signal.</sub></p>
