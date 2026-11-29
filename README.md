# Cymatyx

Cymatyx is a webcam-driven biofeedback instrument. The camera samples changes in facial skin color to estimate pulse. The session engine uses available readings to adjust stereo sound and guide breathing. An optional visual output follows the audio beat. Pulse sensing uses the camera. The microphone opens for spoken questions.

## Run locally

Use a recent Node.js version supported by Vite 7 (20.19+ or 22.12+) and Python 3.10–3.12 for local speech.

```sh
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000) in Chrome or Edge. The initial install downloads the quantized Kokoro voice and Whisper Base transcription models into `.speech/`. Set `CYMATYX_PYTHON` to a Python executable if setup cannot find one. Run `npm run speech:install` to retry. Camera tracking also needs access to the MediaPipe model and WASM assets on startup.

## First session

1. Open **Settings** and enable the camera preview. Grant browser permission, choose your webcam, and check framing. For access from another device, use HTTPS.
2. On **Instrument**, select Relaxation, Focus, or Energy. Put on stereo headphones and press **Start**. The camera view shows the forehead and cheek sampling regions when face tracking is available.
3. Watch the signal monitor for pulse acquisition. Heart rate, RMSSD, and coherence appear as their measurement windows fill and the signal passes quality checks. An unavailable reading appears as `--`. Face tracking can succeed before a pulse estimate is available.
4. Use **Synth tuning** to change carrier frequency, beat frequency, or volume. **Resume adaptive tuning** returns manual frequency overrides to session control. The soundscape mixer adds ambient layers, and the timeline lets you inspect current and saved runs.

## Visual output

On **Instrument → Visual entrainment**, choose Resonance field, Bilateral sweep, Radial expansion, or Orbital pursuit. Toggle **Visuals on** before or during a session. The resonance field shows a static preview at rest. Its simulated geometry responds to carrier frequency, and its motion uses the audio clock. The pulse waveform and pulse spectrum display camera measurements separately.

**Beats per visual cycle** controls the pacing. At an 8 Hz audio beat and 16 beats per cycle, one visual cycle takes two seconds. Switching patterns or disabling visuals leaves the session running.

## Voice and AI

Kokoro Heart provides local speech output. **Talk to Cymatyx** starts microphone recording, and **Finish speaking** sends that turn to the local faster-whisper service. Typed questions also work.

In **Settings**, choose fixed local responses or enable **LLM**. For OpenAI, Anthropic, OpenRouter, or NanoGPT, select the provider, enter an API key, choose **Save key & load models**, and pick the **Default model**. A local or custom OpenAI-compatible server can also supply a model.

When you select a cloud model, your chat request can include the transcript, recent turns, and session readings. The camera frames are processed in the browser. Keep the local `.speech/` directory private.

## Build and verify

```sh
npm test
npm run build
npm run preview
```

For browser tests, run `npx playwright install chromium` and then `npm run test:e2e`. The Vite development and preview servers include the local speech and provider endpoints. A static-only deployment needs corresponding backend services for those features.

The webcam estimates pulse from optical changes. Motion and lighting affect readings. The app does not measure EEG or verify a neural entrainment response.

[Signal engine](src/engine/) · [Session orchestration](src/session/orchestrate.ts) · [Engine tests](tests/engine/) · [Original v2 design](docs/superpowers/specs/2026-09-04-cymatyx-v2-design.md)
