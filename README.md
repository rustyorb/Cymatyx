<div align="center">
  <img src="assets/banner.svg" width="100%" alt="Cymatyx — a webcam reads your heart; the sound adapts to it">
</div>


<p align="center"><strong>Closed-loop biofeedback for headphones, webcam, and screen.</strong><br>
Cymatyx samples pulse from the forehead and cheeks, adjusts the sound to the session, and draws a visual rhythm from the audio clock.</p>
<p align="center">
<img src="https://img.shields.io/badge/sensor-webcam%20rPPG-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="sensor: webcam rPPG">
<img src="https://img.shields.io/badge/audio-binaural%20%2B%20isochronic-ea79ad?style=for-the-badge&amp;labelColor=19161e" alt="audio: binaural + isochronic">
<img src="https://img.shields.io/badge/voice-Kokoro%20%2B%20Whisper-ffa66b?style=for-the-badge&amp;labelColor=19161e" alt="voice: Kokoro + Whisper">
<img src="https://img.shields.io/badge/unit%20tests-119%20passing-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="unit tests: 119 passing">
</p>
<p align="center"><a href="#run-it">Run it</a> · <a href="#watch-the-field">Watch</a> · <a href="#instrument-tour">Tour</a> · <a href="#first-session">First session</a> · <a href="#the-loop">Signal path</a> · <a href="#the-engine">Engine</a> · <a href="#voice-and-ai">Voice &amp; AI</a> · <a href="#questions">Questions</a> · <a href="#for-tinkerers">Tinkerers</a></p>
<p align="center"><img src="docs/readme/console.webp" width="100%" alt="Cymatyx Instrument screen with the resonance preview, camera, pulse monitor and synth tuning."></p>

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Run it

Use a recent Node.js version supported by Vite 7 (20.19+ or 22.12+) and Python 3.10–3.12 for local speech.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) in Chrome or Edge. The initial install downloads the quantized Kokoro voice and Whisper Base transcription models into `.speech/`. Set `CYMATYX_PYTHON` to a Python executable if setup cannot find one. Run `npm run speech:install` to retry. Camera tracking also needs access to the MediaPipe model and WASM assets on startup.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Watch the field

<p align="center"><img src="docs/readme/carrier-sweep.gif" width="100%" alt="Seven successive carrier settings change the shape of the simulated resonance field."></p>

<p align="center"><sub>Captured from the running instrument. The carrier steps from 200 to 600 Hz with the camera off. This is the static tuning preview at seven settings. During a session the audio beat also drives motion.</sub></p>

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Instrument tour

<table>
<tr>
<td width="50%"><img src="docs/readme/input.webp" alt="Session input with camera status, pulse comparison and breathing controls"><br><sub><b>Session input.</b> At rest the camera says offline. During acquisition this tile carries the face overlay, sampled skin regions and tracking feedback.</sub></td>
<td width="50%"><img src="docs/readme/tuning.webp" alt="Carrier, beat and synth volume controls"><br><sub><b>Synth tuning.</b> Set frequencies with the knobs or enter Hz directly. Resume adaptive tuning returns the frequencies to session control.</sub></td>
</tr><tr>
<td><img src="docs/readme/mixer.webp" alt="Ambient channel faders and stereo output meters"><br><sub><b>Soundscape mixer.</b> Balance the ambient channels, set their master level, or solo the synth. The output meters show the instrument’s stereo peaks.</sub></td>
<td><img src="docs/readme/settings.webp" alt="Settings for camera, signal method, voice, chat model and coaching"><br><sub><b>Settings.</b> Preview a webcam, select the pulse extraction method, test speech and configure a chat provider.</sub></td>
</tr></table>

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## First session

1. Open **Settings** and enable the camera preview. Grant browser permission, choose your webcam, and check framing. For access from another device, use HTTPS.
2. On **Instrument**, select Relaxation, Focus, or Energy. Put on stereo headphones and press **Start**. The camera view shows the forehead and cheek sampling regions when face tracking is available.
3. Watch the signal monitor for pulse acquisition. Heart rate, RMSSD, and coherence appear as their measurement windows fill and the signal passes quality checks. An unavailable reading appears as `--`. Face tracking can succeed before a pulse estimate is available.
4. Use **Synth tuning** to change carrier frequency, beat frequency, or volume. **Resume adaptive tuning** returns manual frequency overrides to session control. The soundscape mixer adds ambient layers, and the timeline lets you inspect current and saved runs.

## Visual output

On **Instrument → Visual entrainment**, choose Resonance field, Bilateral sweep, Radial expansion, or Orbital pursuit. Toggle **Visuals on** before or during a session. The resonance field shows a static preview at rest. Its simulated geometry responds to carrier frequency, and its motion uses the audio clock. The pulse waveform and pulse spectrum display camera measurements separately.

**Beats per visual cycle** controls the pacing. At an 8 Hz audio beat and 16 beats per cycle, one visual cycle takes two seconds. Switching patterns or disabling visuals leaves the session running.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## The loop

> ### The loop *is* the architecture.<br/>Sensor → engine → bus ← rules → synth → speakers → body → sensor.

Everything in the app is one signal path, modeled literally. The spine is a **control-voltage bus**: a
single typed store of named signals (`bpm`, `hrv_rmssd`, `coherence`, `sqi`, `beat_hz`, `carrier_hz`,
`breath_phase`, `cam_live`, `session_state` …), each stamped when written, each `null` until something
real produced it. The scalar readouts subscribe to this bus. Camera video and waveform arrays go directly to their displays. Instrument tests cover the `--` behavior when a measurement is missing.

```mermaid
flowchart LR
    subgraph SENSOR["📷 SENSOR — main thread"]
        CAM["<b>camera.ts</b><br/>getUserMedia + MediaPipe<br/>478 face landmarks"]
        ROI["<b>roi.ts</b><br/>forehead + both cheeks<br/>mean RGB per frame"]
    end
    subgraph ENGINE["🫀 ENGINE — Web Worker"]
        CAND["<b>candidates.ts</b><br/>GREEN · CHROM · POS"]
        SPEC["<b>spectrum.ts</b><br/>Hann DFT · SQI · parabolic peak"]
        PK["<b>peaks.ts</b><br/>sub-sample beats → RMSSD"]
        COH["<b>coherence.ts</b><br/>0–100"]
    end
    subgraph BUS["🔌 BUS — the control voltage"]
        B["<b>Typed signals</b><br/>null = no reading"]
    end
    subgraph RULES["📐 RULES — pure, offline"]
        MOD["<b>modulate.ts</b><br/>goal preset + HR zone + coherence<br/>slew-limited"]
    end
    subgraph SYNTH["🔊 SYNTH — AudioWorklet"]
        WK["<b>worklet.ts</b><br/>3 binaural layers<br/>isochronic pulse"]
    end
    CAM --> ROI --> CAND --> SPEC --> PK --> COH --> B
    B --> MOD --> B
    B --> WK
    WK -. speakers → body → face .-> CAM
    style SENSOR fill:#2d2416,stroke:#ffb648,color:#f0e6d2
    style ENGINE fill:#2a1a17,stroke:#b3382a,color:#f0e6d2
    style BUS fill:#1a2418,stroke:#4f7d43,color:#e6eef0
    style RULES fill:#16242d,stroke:#3d9ae8,color:#e6eef0
    style SYNTH fill:#2b2414,stroke:#d4a700,color:#f0e6d2
```

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## The engine

Remote photoplethysmography at 30 fps off a consumer webcam, ported from the papers and checked against
an Apache-2.0 reference implementation (QualityPhys/CRVSE), reviewed adversarially before the rewrite, and
reviewed twice more after it — once by a Claude reviewer, once by GPT-6 Astra, independently, both with
in-memory probes rather than opinions. What the reviews changed is in the table.

| | the hard part | what the engine does about it |
|:--:|---|---|
| **1** | **Illumination drift swamps the pulse.** Green-channel amplitude is ~0.4 % of the mean; a lamp flicker or a head turn is 5 %. | Three candidate projections per frame — **GREEN** (raw), **CHROM** (de Haan & Jeanne 2013), **POS** (Wang et al. 2016). CHROM/POS cancel multiplicative common-mode drift; the synthetic tests prove GREEN's peak gets captured by drift while POS/CHROM stay on the pulse. |
| **2** | **Which candidate to trust.** | Each gets a spectral **SQI** — power within one native FFT bin of the peak over total in-band power (the reviewer caught v1 measuring ±1 BPM instead of ±1 bin, which made the scores incomparable). **AUTO** keeps the incumbent method unless a rival beats it by 15 %, so it does not flap. |
| **3** | **One patch of skin is not enough.** | **Three ROIs** (forehead + both cheeks) from MediaPipe landmarks. Each ROI gets its own SQI; ROIs below half the best are dropped; the rest are fused SQI-weighted. A cheek covered by a hand does not wreck the estimate (tested). |
| **4** | **Webcams do not deliver 30 fps.** | The engine measures fps **from the timestamps in its window** rather than trusting the caller. ±5 ms jitter and 5 % dropped frames stay within 1 BPM (tested). |
| **5** | **Estimating the peak between spectral bins.** | Hann-windowed DFT scanned at 1-BPM steps over 45–180, then **parabolic refinement on log-power** for sub-BPM peaks. |
| **6** | **HRV from 30 fps is quantized to ±33 ms** — larger than the RMSSD being measured. | Beats are located to **sub-sample precision** (parabola through the three samples around each maximum) and timestamps interpolated. The first run of the suite caught exactly this: "regular" synthetic beats came back with 29 ms of RMSSD that was pure sampling artifact. |
| **7** | **Lucky noise looks like a weak pulse.** Measured: pure sensor noise can score SQI 0.6 and peak prominence 7 on a single frame — a weak real pulse scores 0.45 and 5. | Single-frame quality cannot tell them apart, so the engine gates on **physics instead**: a real pulse shows the **same frequency in at least two of the three ROIs** (noise disagrees) and **remains stable across recent frames** (noise wandered 15–110 BPM in the measurement). SQI floor + prominence floor + ROI agreement + temporal lock; all eight noise seeds end with no BPM, every real-pulse case still reads. |
| **8** | **"Coherence" is easy to fake.** The first metric (CV + autocorrelation of an RMSSD history) scored white noise at 64–70 and metronomic beats at 5 — a reviewer measured it. | Replaced by the **spectral tachogram** definition: a continuous **beat tracker** keeps one identity per beat across overlapping windows; the RR series is resampled to 4 Hz and the share of power within one bin of the dominant 0.03–0.4 Hz peak is the score. Measured: resonant 0.1 Hz breathing 98–100, white-noise RR 26–43. Needs 15 beats over 20 s; `--` before that. |
| **9** | **Never a spurious number.** | `null` until 3 s of samples; a 1 s hole in the stream (face lost, tab hidden) restarts the window; a session with no readings records nulls, not zeros; too few calibration readings → RSA baseline `--`. |

The whole engine is pure TypeScript with no DOM dependency, so it runs in a **Web Worker** and every
piece has synthetic-signal tests with stated tolerances (the sub-BPM, drift, jitter, multi-ROI and SQI
cases above are all in `tests/engine/`).

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## The rules

The only modulator in M1 is an **offline rule engine** — no model, no cloud. A goal preset
(RELAXATION 7.83 Hz · FOCUS 14 Hz · ENERGY 18 Hz beat) is adjusted by the HR zone (high HR under
RELAXATION → slower beat and slower breath; low HR under ENERGY → push the beat up) and by coherence
(rising coherence deepens the isochronic pulse a little, capped). Every parameter is **slew-limited**
per 500 ms tick, so the sound *adapts* rather than lurches. The rules are a pure function and are
table-tested, including a 100-tick convergence check.

## The synth

An **AudioWorklet** renders three harmonic binaural layers (left = carrier·k, right = (carrier + beat)·k,
k ∈ {1, 1.5, 2}) under an isochronic amplitude pulse at the beat rate. Parameters glide per audio block
so a bus patch never clicks. START is the user gesture that unlocks audio, so the synth starts before the
camera; the smoke test checks the analyser is actually producing samples. The Web Audio oscillator fallback supplies session audio when the worklet is unavailable.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Voice and AI

Kokoro Heart provides local speech output. **Talk to Cymatyx** starts microphone recording, and **Finish speaking** sends that turn to the local faster-whisper service. Typed questions also work.

In **Settings**, choose fixed local responses or enable **LLM**. For OpenAI, Anthropic, OpenRouter, or NanoGPT, select the provider, enter an API key, choose **Save key & load models**, and pick the **Default model**. A local or custom OpenAI-compatible server can also supply a model.

When you select a cloud model, your chat request can include the transcript, recent turns, and session readings. The camera frames are processed in the browser. Keep the local `.speech/` directory private.

### Automatic coaching

- **The honesty validator**— every LLM line is checked before it is spoken: ≤ 30 words, no banned claims,
  and **every digit in it must be a number from the moment**. A line that invents a heart rate is replaced
  by the fixed-line template. Every event × band template passes the same validator (tested).
- **Events** — calibration begins, first pulse lock, session active, coherence band change (with hysteresis),
  a check-in every 90 s, session end (spoken from the saved record, not the now-dark bus). At least 40 s
  between lines; nothing interrupts a line in progress; the synth ducks to 35 % while the coach speaks and the
  patch bay shows the ducked gain, because the bus carries what the synth was actually told.
- **The strip** on the front: a mute latch and *exactly* the last line spoken. TTS down? The line still shows
  and the voice lamp goes red with the reason under the jack.
- **Dev-only fake providers** under `/mock/v1` (a 0.3 s WAV and a one-line "brain") make the browser smoke
  deterministic: START lights both jacks, the voice jack Test plays, the brain jack Fetch/Test composes.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Sessions

`idle → warming → calibrating → active → summary`. Warming ends at the first real BPM. Calibration is 30 s
of guided breathing; the RSA baseline is the HR swing over that window. Only readings taken while `active`
enter the record (averages, peak coherence, sample count, series), persisted locally with Dexie.
A camera denial is shown on the rack in red and returns the machine to idle — it never fakes a session.

The session timeline can also open a saved run. Use the cursor to inspect the available readings and audio parameters at a point in time.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Questions

**Why can I see my face but still have no BPM?** The tracker can locate skin before the engine has enough consistent color samples for a pulse estimate. Check the forehead and cheek overlays, lighting, and acquisition message. HRV and coherence need a longer beat history.

**Can the coach hear my pulse?** The pulse signal comes from video. The microphone records a question when you use Talk to Cymatyx.

**What does the visual frequency mean?** At an 8 Hz beat with 16 beats per cycle, the animation completes a cycle every two seconds. Its rate describes the stimulus on screen. Cymatyx has no EEG input.

**What leaves my machine?** The browser processes camera frames. Local Whisper transcribes microphone turns and local Kokoro synthesizes replies. Selecting a cloud chat provider sends it the prompt and relevant session context.

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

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

### Source layout

```
Cymatyx/
├── src/
│   ├── bus/            the control voltage -- typed signals, stamped, null until real
│   ├── engine/         pure rPPG math -- candidates, spectrum+SQI, peaks→RMSSD, coherence, worker
│   ├── sensor/         camera + MediaPipe landmarks → three ROIs of mean RGB
│   ├── rules/          goal presets + the offline modulator (slew-limited, pure)
│   ├── synth/          AudioWorklet (3 binaural layers + isochronic pulse) and its node graph
│   ├── session/        state machine, Dexie persistence, the orchestrator that wires the loop
│   └── ui/             the Silver Rack -- instruments (nixie, VU, tally, latches, mushroom) + rack front/back
├── speech/             local model installation, transcription and speech synthesis
├── server/             cloud provider connections
├── scripts/rppg/       replay and comparison utilities
├── tests/              mirrors src -- synthetic-signal engine tests with stated tolerances
├── e2e/                Playwright smoke with a fake camera device
├── docs/superpowers/   the v2 design spec and the M1 implementation plan
└── PRODUCT.md          product truth carried forward from v1: local-first, honest claims, never cyan
```

<p align="center"><img src="docs/readme/divider.svg" width="100%" alt=""></p>

## Project history and design

The v2 rewrite started with the camera-to-synth loop, followed by the spoken coach. The original design documents preserve that history, including the early Silver Rack concept. The current instrument adds two-way voice, provider selection, manual tuning, a soundscape mixer, session history and four visual methods. A dedicated 40 Hz light protocol remains a design proposal.

[Original design](docs/superpowers/specs/2026-09-04-cymatyx-v2-design.md) · [M1 implementation plan](docs/superpowers/plans/2026-09-04-cymatyx-v2-m1-plan.md) · [M2 coach design](docs/superpowers/specs/2026-09-04-cymatyx-v2-m2-coach-design.md) · [Product principles](PRODUCT.md) · [Engine tests](tests/engine/)

<p align="center"><em>The loop is the architecture. A reading the instrument did not take is a dash, not a zero.</em></p>
