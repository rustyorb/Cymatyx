<p align="center"><img src="docs/readme/hybrid/experience.webp" alt="Cymatyx biofeedback instrument. The console shows its resonance field beside the optical camera input." width="100%"></p>
<p align="center">Cymatyx is a desktop-browser instrument for composing with sound, light and your optical pulse.<br>Start with a guided preset, write a multitrack score, or compare two sessions using their recorded signals.<br>Camera processing and the default speech models run locally.</p>
<p align="center">
<img src="https://img.shields.io/badge/sensor-webcam%20rPPG-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="sensor: webcam rPPG">
<img src="https://img.shields.io/badge/synthesis-multitrack%20stereo-ea79ad?style=for-the-badge&amp;labelColor=19161e" alt="Multitrack stereo synthesis">
<img src="https://img.shields.io/badge/visuals-layered%20GLSL-c6a6f3?style=for-the-badge&amp;labelColor=19161e" alt="Layered GLSL visuals">
<img src="https://img.shields.io/badge/voice-Kokoro%20%2B%20Whisper-ffa66b?style=for-the-badge&amp;labelColor=19161e" alt="voice: Kokoro + Whisper">
<img src="https://img.shields.io/badge/unit%20tests-Vitest-b979f2?style=for-the-badge&amp;labelColor=19161e" alt="Unit tests with Vitest">
</p>
<p align="center"><a href="#open-the-instrument">Setup</a> · <a href="#choose-a-starting-point">Presets and experiments</a> · <a href="#frequency-and-effect-atlas">Atlas &amp; A/B</a> · <a href="#multitrack-sessions">Composer</a> · <a href="#how-it-works">Signal path</a> · <a href="#your-first-session">First session</a> · <a href="#questions">Questions</a> · <a href="#for-tinkerers">Development</a></p>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Open the instrument

1. Install Node.js 20.19+ or 22.12+ and Python 3.10–3.12.
2. From the project directory, run:

```sh
npm install
npm run dev
```

3. Open [localhost:3000](http://localhost:3000) in Chrome or Edge. The first installation downloads the local speech models.

**Windows:** After the initial `npm install`, double-click `start.bat` to launch Cymatyx and open it in your default browser. Leave the console open while you use the app. End any active session in the instrument, then double-click `stop.bat` to shut down the server and its local speech workers.

<details>
<summary><b>Speech installation and network access</b></summary>

Set `CYMATYX_PYTHON` to your Python executable if setup cannot find it. Run `npm run speech:install` to retry. Speech models live in `.speech/`. Starting camera tracking also requires access to the MediaPipe model and WASM assets.

</details>

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Watch the field change

<p align="center"><img src="docs/readme/timelapse.gif" alt="The actual resonance preview changes shape as the carrier is tuned from 200 to 560 Hz." width="100%"></p>

<p align="center"><sub>The capture script enters successive carrier values in the running app. Each frame shows the resulting preview with its carrier value captioned below. Audio and camera capture are off during this tuning demonstration.</sub></p>

## Choose a starting point

| If you want to… | Start here |
|---|---|
| Hear what a preset changes | Open **Session presets**, select **Pitch comparison · 432 / 440** and click **Apply preset**. In **Instrument → Frequency bank and manual routing**, route 440 Hz to **Audio carrier** to change pitch while the beat and visual rate stay steady. |
| Use your pulse as an input | Apply **Pulse mirror**, enable visual output and start a session. Once the camera acquires a pulse, the optical waveform shapes the sound envelope and field brightness. |
| Write a score | Open **Composer**. The opening segment pairs a Harmonic Box X voice with a cortical spiral. Add a track, draw a parameter change with keyframes and export the score as JSON. |
| Compare two arrangements | In **Research → Atlas composition concepts**, select **Theta Hypnagogic** and arm the blinded comparison. Run a session, record your impression in **Experiments**, then reveal which version played. |

Use **Research** to search the built-in frequency banks and their source references. **Review frequency draft** opens an editable v1 proposal in Composer. Saving a proposal and arming its score are separate actions.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Frequency and effect atlas

Open **Research** to explore **348 built-in findings**. The original collection contributes 129 and Atlas v2 contributes 219 unique records. The supplied file declares 472 in its metadata. Cymatyx counts the rows it actually loads and shows browser-local additions separately.

![Cymatyx Research workspace with H001 selected, its 4.53 Hz beat, evidence grade, contradictory EEG finding and DOI source trail](docs/readme/hybrid/atlas-finding.webp)

Try **H001** in the search box. The source reports a **4.53 Hz beat** and a **300 Hz carrier**. The same record gives the theta claim grade C and records a comparison that found no EEG power gain over pink noise. Expand **Source trail** to open the paper or **Complete source record** to see the supplied fields. Other entries use units such as nanometres, decibels and microtesla. The protocol author can retrieve these records, their quantities and their source notes while preparing an editable score.

### Hear the same beat two ways

**Theta Hypnagogic (TPL-03)** is a 20-minute headphone comparison. Its app mapping uses a 300 Hz carrier and a 5 Hz beat. In the binaural version, the ears receive different steady tones. In the monaural version, each ear receives both tones and their sum rises and falls five times per second. The figure shows the first 400 milliseconds of actual digital output at the same scale.

![Stereo peak envelopes rendered from the two TPL-03 scores. Both binaural channels hold their amplitude. Both monaural channels have two amplitude minima in 400 milliseconds.](docs/readme/hybrid/atlas-stereo.svg)

1. Open **Research → Atlas composition concepts** and choose **TPL-03 · Theta Hypnagogic**. Compare **Research parameters** with **Supplied app parameters**. **Review template score** opens one variant for editing.
2. Choose the binaural and monaural variants, then select **Replace A/B and arm blinded comparison**. This replaces both working slots. Save any edits you want to keep in the composition library first.
3. Press **START**, listen, then **STOP**. Under **Experiments**, enter your experience notes and rating and select **Save experience**. **Reveal recorded condition** identifies the score behind that run’s blind code.
4. Use **Export experiment JSON** for the full run, including the assignment key. The biometric CSV includes timestamped observations and masks segment names while the run is blinded. Unavailable optical readings stay empty.

<details>
<summary><b>Inspect the template and its two score variants</b></summary>

![Theta Hypnagogic template in the running instrument with the supplied research and app settings, linked atlas IDs and both comparison selectors](docs/readme/hybrid/atlas-template.webp)

</details>

### What the 30 templates can do

| Availability | Templates | What you can operate |
|---|---:|---|
| Playable scores | 18 | 30 editable variants, including carrier sweeps, interaural phase shifts, chord tunings and rhythmic pulses |
| Display diagnostic | 1 | Measures browser frame cadence without producing a light stimulus |
| Hardware-dependent | 6 | Describes the equipment and exposure parameters required by the concept |
| Research-only | 2 | Preserves the original protocols, including the clinical seizure-provocation record, for inspection |
| Unsupported | 3 | Identifies the missing capability for notch filtering, the three-way noise comparison or month-long scheduling |

**Take your work with you.** Use **Atlas JSON exchange** for findings and **Composition template JSON exchange** for research concepts. Importing merges new IDs into this browser and checks template references. Composer has separate score JSON controls for editable, playable arrangements. The original data files retain their supplied metadata. [Atlas source](src/research/assets/v2/atlas.json) · [Template source](src/research/assets/v2/compositions.json)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## How it works

<p align="center"><img src="docs/readme/flow.svg" alt="The webcam feeds the pulse engine, the signal monitor displays the measurement, and session rules drive the stereo synth and audio-paced visuals." width="100%"></p>

The camera measures color changes in the forehead and both cheeks. Session rules use pulse and coherence estimates to adjust the synth. Pulse mirror also sends the optical waveform to the audio envelope and visual brightness between rule updates. In a composed session, the audio clock advances the score and the browser presents its visual layers on available display frames. Before a session starts, the console shows the following status.

```text
Camera offline
Static preview · visuals off
```

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## A look around

| Workspace | What you can do |
|---|---|
| Experience | Browse and apply guided presets, see effective tuning, talk to the coach, or enter the immersive field. Escape leaves immersive view. |
| Instrument | Inspect the optical waveform, spectrum and stereo phase. Tune the carrier and beat, set feedback rules, route light and mix ambient channels. |
| Composer | Edit either score slot, reuse segments, set conditional transitions and draw automation. The inspector shows an isolated stereo render or the visual modulation shape. |
| Experiments | Select a current, partial, historical or scored run. Scrub the timeline, compare scored intervals, annotate and export. |
| Research | Search frequency banks and the effect atlas, follow source trails, inspect composition templates, exchange JSON, or send an editable score to Composer. |
| Settings | Select and preview the camera, choose the optical method, configure voice and model providers, and test the connections. |

![Instrument workspace with an oscillator field, live stereo phase scope and test camera input](docs/readme/hybrid/instrument-live.webp)

The transport stays visible across all six workspaces. The field renders in Experience and Instrument. Leaving those screens keeps the audio session and score running. A local recording has its own player and pause control. [Workspace gallery and verification](docs/hybrid-workspaces.md)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Your first session

1. Open **Settings** and enable the camera preview. Grant browser permission, choose your webcam, and check framing. For access from another device, use HTTPS.
2. On **Experience**, select Relaxation, Focus, or Energy. Put on stereo headphones and press **Start**. The camera view shows the forehead and cheek sampling regions when face tracking is available.
3. Open **Instrument** and watch the signal monitor for pulse acquisition. Heart rate, RMSSD, and coherence appear as their measurement windows fill and the signal passes quality checks. An unavailable reading appears as `--`. Face tracking can succeed before a pulse estimate is available.
4. Use **Synth tuning** to change carrier frequency, beat frequency, or volume. **Resume adaptive tuning** returns manual frequency overrides to session control. The soundscape mixer adds ambient layers, and **Experiments** lets you inspect current and saved runs.

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Inside the instrument

### Multitrack sessions

The **Multitrack session composer** layers a score over any instrument preset. Arrange reusable segments, automate track parameters on a timeline and branch on measured BPM, SQI or coherence. Individual audio and visual layers can run freely or join a Kuramoto-style oscillator network. Both the protocol JSON and the recorded run retain source references and evidence status.

![Cymatyx composer showing a Harmonic Box X voice, an independent visual layer and its scale automation curve](docs/readme/hybrid/composer.webp)

| Compose | Available controls |
|---|---|
| Stereo audio | Multiple carriers, combined binaural and monaural offsets, Harmonic Box X, independent ear modulation, AM/FM, chirps, pulse packets, noise mix, orbit, pan and far-ear delay |
| Procedural visuals | Independently colored left/right GLSL layers with cortical spirals, Julia fractals, interference patterns and harmonic rosettes |
| Hardware light | Existing AudioStrobe plus SpectraStrobe stereo RGB encoding and local recording playback with reference detection |
| Experiments | Fixed or randomized A/B arms, an instrument-only baseline, session notes, subjective ratings, quality and screen-correlation diagnostics, biometric CSV and full-run JSON |

![Production score overlay and audio-clock-driven interference field during acquisition](docs/readme/hybrid/output.webp)

Open **Composer**, choose **Play score on session start**, then press **START**. Switch **Visuals on** to display the score. After **STOP**, open **Experiments** to compare and export runs. The guide covers composing a first session, protocol fields, frequency catalog IDs, audio routing and the limits of software timing measurements. [Session composer and protocol guide](docs/session-protocol.md)

<details open>
<summary><b>Optical pulse acquisition</b></summary>

The worker keeps up to 240 timestamped samples per region. At 30 fps this covers about eight seconds. The first 90 samples give the engine enough data to start testing candidates.

| Stage | What the engine does |
|---|---|
| Extract | AUTO compares GREEN, CHROM and POS. Settings also offers LGI, which projects out the dominant RGB direction before extracting the green residual. |
| Fuse regions | The engine scores the forehead and each cheek separately. It groups matching spectral peaks, downweights poorly exposed regions and combines the strongest cluster. |
| Estimate frequency | Frame timestamps determine the effective sample rate. The engine scans 45–180 BPM and refines the spectral peak between bins. AUTO favors the current method until a rival clears its switching margin. |
| Lock | Regional agreement supports acquisition. A single well-exposed region can qualify with a strong, stable spectrum. Tracking uses hysteresis while motion, lost tracking or stale input can interrupt a reading. |
| Estimate variability | The engine interpolates pulse maxima between frames to estimate beat intervals and RMSSD. A beat tracker reconciles overlapping windows. |
| Score coherence | At least 15 RR samples spanning 20 seconds are required. The worker resamples up to two minutes of intervals at 4 Hz and scores concentration around the dominant frequency in the 0.03–0.4 Hz band. A 0.03 Hz cycle takes about 33 seconds. |
| Recover | A gap longer than one second resets the analysis window. The BPM display labels a last-valid value with its age for up to eight seconds. Feedback and session logging use current measurements. |

[Engine implementation](src/engine/engine.ts) · [Coherence calculation](src/engine/coherence.ts) · [Synthetic-signal tests](tests/engine/)

</details>

<details>
<summary><b>Adaptive sound and manual tuning</b></summary>

Relaxation starts at a 7.83 Hz beat, Focus at 14 Hz, and Energy at 18 Hz. Rules adjust targets on a 500 ms tick as readings become available. Manual frequency overrides take precedence until you select **Resume adaptive tuning**.

The audio worklet generates three stereo layers with carrier multipliers of 1, 1.5, and 2. Each right-channel frequency equals its left-channel frequency plus the selected beat. A sinusoidal amplitude envelope pulses at the beat rate. At a 200 Hz carrier and an 8 Hz beat the three stereo pairs are 200/208, 300/308, and 400/408 Hz. Rain, ocean, wind, and brown noise have independent mixer levels.

</details>

<details>
<summary><b>Guided presets, optical feedback and visual timing</b></summary>

On **Instrument → Session presets**, select a composition to preview its instructions and frequencies. **Apply preset** sets the sound, pacing, feedback and visual pattern. Start the session and toggle **Visuals on** for simultaneous output. The frequency bank can change just the carrier, beat or visual rate. Numeric controls accept intermediate values.

**Composition library** in Experience and Composer includes the original 22 multitrack scores and 30 Atlas score variants. Try **Phantom Root** for the missing fundamental, **Threshold of Lock** for oscillator synchronization, or **Pulse Engraver** to route the measured pulse to pitch and geometry. Select **Review editable copy** to inspect a score or **Replace slot and arm for next start** to prepare playback. **Save edited score as** keeps variations in this browser. The **Modulation matrix** adds layer waveforms or current optical measurements to a parameter on top of its keyframes.

![Editable composition library and layer map](docs/readme/hybrid/score-library.webp)

**My presets** saves your settings locally under a name. Recall a saved combination after reopening the app, or save under the same name to update it. The hardware-output switch is independent of preset recall.

| Start with | What to do |
|---|---|
| Pulse mirror | Hold your face steady until the camera locks. Each valid optical sample shapes the synth envelope and field brightness. Camera, filtering and display delays affect timing relative to the heartbeat. |
| Coherence composition | Follow the 0.1 Hz guide. Upper harmonics crossfade at the chosen coherence threshold. |
| Vascular tide | Breathe normally and watch the 33-second pacing guide. The controller compares HR and coherence readings across a 15-second observation interval. It measures optical pulse, without a blood pressure or vascular-tone sensor. |
| Tension and release | Follow the hand pacer while breathing normally. With coach and TTS enabled, short cached voice cues mark rising and falling phases. |
| Theta drift | Set two frequency rails or tell the coach “set drift rails from 4 to 8 Hz”. Linked visuals follow the changing audio beat. |
| Fundamental and octave | Compare one audio beat with two visual pulses. Quadrature study instead offsets the two sides by 90 degrees. |

The seven-frequency sweep replaces the default 30-second baseline when selected before START. The guide steps through 0.5, 0.25, 0.15, 0.10, 0.075, 0.05 and 0.04 Hz. Each stage allows one settling cycle, three analysis cycles and 2.5 seconds for beat collection. Fourier projection estimates gain in BPM per unit cue and phase relative to the guide. At least two usable stages with a fit of 50% or higher are needed to select the strongest tested frequency. The reference is the displayed cue. Actual respiration and muscle force are unmeasured.

**Visual entrainment** includes the four geometric modes plus pulse field, orthogonal split, red frequency ramp and uniform Ganzfeld. An 8 Hz beat divided by 16 produces one visual cycle every two seconds. Display timing offers duty or pulse width, phase and a hold-time/scan-out model. Browser output is frame-quantized. Fast settings may alias and saturated red flicker can provoke photosensitive seizures.

**AudioStrobe** accepts local stereo recordings through the browser audio player. Each channel is demodulated at 19.2 kHz. The separate hardware-output switch encodes a stereo pulse train on the session audio output. Use a compatible decoder and a signal path that preserves the carrier. Hardware brightness and actual monitor persistence require external measurement. Named frequency bands and presets describe signal settings and creative intent.

The pacing modes and cue-response sweep are Cymatyx implementations inspired by the Vaschillos’ work. The intermediate frequencies, stage lengths and fit threshold are application choices. [Seven-frequency study](https://www.scitepress.org/Papers/2009/14340/) · [Cardiovascular loop model](https://www.scitepress.org/Papers/2010/26912/) · [Rhythmical muscle tension study](https://pmc.ncbi.nlm.nih.gov/articles/PMC3094735/)

</details>

<details>
<summary><b>Conversation and automatic coaching</b></summary>

Kokoro Heart provides local speech output. **Talk to Cymatyx** starts microphone recording, and **Finish speaking** sends that turn to the local faster-whisper service. Typed questions also work.

In **Settings**, choose fixed local responses or enable **LLM**. For OpenAI, Anthropic, OpenRouter, or NanoGPT, select the provider, enter an API key, choose **Save key & load models**, and pick the **Default model**. A local or custom OpenAI-compatible server can also supply a model.

With a model selected, ask for an atlas lookup, a variation of a named score, or a comparison with a recorded session. The coach can stage a validated editable proposal, recall a recorded score, or save a named composition. Inspect the proposal in Composer and arm the score when ready. A cloud conversation can include the transcript, recent turns, instrument configuration and requested score or session data, including biometric summaries and experience notes. The camera frames are processed in the browser. Keep the local `.speech/` directory private.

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
| Pulse extraction | GREEN, CHROM, POS and LGI, with AUTO selection among GREEN, CHROM and POS |
| Analysis window | Up to 240 frames; analysis starts at 90 samples and publication also requires a stable candidate |
| Calibration | Default 30-second RSA baseline, or an optional seven-rate cue-response sweep |
| Timing | Goal-based modulation updates every 500 ms. The audio worklet advances score segments and keyframes on the sample clock. Display updates follow the browser frame cadence. |
| Signal tests | Vitest checks optical pulse estimation, oscillator coupling, stereo synthesis and light decoding. Atlas tests check source-file hashes, template references, units, JSON round trips, and rendered carrier offsets, phase, fades and pulse cadence. |
| Browser tests | Playwright exercises preset recall, score editing and playback, both light formats and voice workflows. Atlas coverage includes import persistence, blinded playback through annotation and reveal, display cadence and an offscreen shader readback. |

```sh
npm test
npm run build
npm run preview
```

For browser tests, run `npx playwright install chromium` and then `npm run test:e2e`. The Vite development and preview servers include the local speech and provider endpoints. A static-only deployment needs corresponding backend services for those features.

After `npm run build`, run `node tools/capture-atlas-readme.mjs` to regenerate the Atlas screenshots and stereo figure from this checkout. It uses Chrome, Playwright and Python with Pillow. The stereo figure renders both template variants through the score player at 48 kHz.

[Session orchestration](src/session/orchestrate.ts) · [Synth processor](src/synth/worklet.ts) · [Visual methods](src/ui/instruments/VisualEntrainment.tsx) · [Original design notes](docs/superpowers/specs/2026-09-04-cymatyx-v2-design.md)

<p align="center"><img src="docs/readme/divider.svg" alt="" width="100%"></p>

## Credits

The hero, tour and animation show the Cymatyx interface. The divider and signal-path illustration are repository artwork. The CSS requests Barlow and IBM Plex Mono with system fallbacks. MediaPipe supplies face landmarks, faster-whisper transcribes spoken questions, and Kokoro voices the replies.

<p align="center"><sub>Follow the signal.</sub></p>
