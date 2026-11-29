# Composing a Cymatyx session

Open **Composer**. A score layers sound and light over the currently configured instrument. **Play score on session start** arms the next START. STOP ends acquisition, score playback and recording together. Completing the final segment leaves the underlying instrument running.

The timeline edits the locally saved slot. The session transport identifies the assigned score, which is captured on START. A running score has its own segment playhead. Selecting a point in the automation graph sets the proposed keyframe time and value. **Set keyframe** writes it. **Segment settings & transitions** opens the reusable segment library and branch editor.

**Research → Review frequency draft** prepares a new v1 document using the selected bank, value and delivery parameter. In **Composer → Protocol author & draft review**, a configured model can also propose a score. The request sends your composition prompt and the v1 registry to the selected provider. Review and edit the JSON, select a destination slot and choose **Replace slot … and leave unarmed**. The existing JSON import/export also accepts independently authored scores.

## First composition

1. Select score **A**. Its opening segment contains a Harmonic Box X voice and a cortical spiral. Select a lane to edit it. Editing a score during playback prepares the next run.
2. For the box voice, try a carrier of 200 Hz and an interaural offset of 6 Hz. The left ear receives 200 and 212 Hz, the right ear 206 and 218 Hz. Box pairing keeps the 2:1 relationship when the offset is automated. Clear box pairing to choose the monaural spacing independently.
3. Add **Orbiting voice**. Pan varies left-to-right. Far-ear delay adds a fractional interaural delay that increases with lateral position. Distance scales amplitude. Multiple audio layers can have separate carriers, packets, AM/FM settings, noise mixes and chirp slopes.
4. Add a visual layer. Choose its geometry, color, eye and modulation waveform. Set **Coupling** to zero for a free oscillator, or increase it to pull that layer toward the network rhythm. **Initial phase** sets its starting angle. **Coupling phase lag** shifts the attracting angle. **Evolution** adds slow deterministic rate variation. The transport reports oscillator synchrony from zero to one.
5. Select an automation parameter, place a point on the curve or enter a time and value, then choose **Set keyframe**. Setting a point at the same time updates it. Clicking its listed time/value removes it. Repeating a segment in the arrangement reuses the same definition.
6. **Early transition** can jump to the first occurrence of a destination segment when BPM, coherence or SQI meets the threshold after the configured delay. SQI is 0–1 and coherence is 0–100. Without a qualifying reading, playback follows the duration and arrangement.
7. Arm the score, press **START**, and switch **Visuals on** to display it. The WebGL overlay can combine log-polar spirals, Julia fractals, interference fields and harmonic rosettes. Audio and hardware-light synthesis run on the Web Audio render clock. The screen projects the most recent applicable worklet snapshot to estimated audio presentation time on each browser repaint.

## SpectraStrobe

For output, assign RGB colors and left/right routing on visual tracks and select **Encode SpectraStrobe RGB from score**. Channel amplitude follows the layer waveform, depth and gain. Geometry and movement control the screen image. During score playback SpectraStrobe takes the hardware route, which shares the green carrier with AudioStrobe. The existing AudioStrobe switch applies outside that route.

| Signal | Frequency | Encoding |
|---|---:|---|
| Reference | 18.2 kHz | 10 Hz per ear, 12.5% duty, opposite phases |
| Red | 18.7 kHz | Independent left and right amplitudes |
| Green | 19.2 kHz | Independent left and right amplitudes |
| Blue | 19.7 kHz | Independent left and right amplitudes |

Full-scale RGB uses a −24 dBFS carrier. The reference uses one quarter of that amplitude. Playback needs an audio sample rate above 39.4 kHz and an output chain that preserves the carriers. Program audio in the same bands can interfere. The PCM implementation was exercised at 44.1 and 48 kHz. Vendor documentation gives the carrier layout and reference level. [Author’s signal suite](https://github.com/scottosx/Audacity-Mind-Machine-Suite) · [Encoder implementation notes](https://mindplacesupport.com/forum/printthread.php?pp=40&t=3173)

For a recording, open **Play an AudioStrobe recording**, choose **SpectraStrobe** as the format and select a local file. The decoder estimates each carrier by quadrature demodulation. Alternating reference pulses establish lock and scale decoded RGB. The two halves of the preview show independent colors. Original stereo program audio passes through. Physical glasses brightness, acoustic output and panel persistence still require external instruments.

## Protocol interchange

**Export protocol JSON** produces the same versioned document accepted by **Import protocol JSON**. The exported score lives independently of local database IDs. Imports replace the selected draft after successful parsing. Existing named presets can store the composer drafts and arming choice. Older named presets remain readable.

| Field | Meaning |
|---|---|
| `version`, `name`, `sources` | Schema version 1, display name and research metadata |
| `sequence` | Ordered segment IDs. An ID may repeat. |
| `segments[]` | Unique `id`, `name`, positive `duration` in seconds, ordered `tracks` and optional `branch` |
| `branch` | `signal`, inclusive `above` threshold, earliest `after` in seconds and `target` segment ID |
| `tracks[]` | ID unique within its segment, name, audio/visual kind, waveform, geometry, color, eye, numeric parameters, automation and sources |
| `params`, `automation` | Initial numeric values and keyed arrays of increasing `{at,value}` points. Values interpolate linearly from the initial value, then hold after the final point. |
| `frequencyIds` | Optional map from a parameter such as `carrier` or `rate` to a catalog ID. Keep the resolved Hz value in `params` so the score plays offline. |
| `sources[]` | Document, reference, evidence status and optional URL, attached to a score or layer. Imported metadata survives export. |

The parameter registry and default document live in [protocol.ts](../src/composer/protocol.ts). Oscillator rates are Hz, phase and lag are degrees, chirp uses Hz/s, FM deviation uses Hz, pan ranges from −1 to 1, and left/right delay uses microseconds at full lateral pan. Layer gain and modulation depth use unit fractions. Automation and coupling update at audio render boundaries. Carrier phases and pulse envelopes advance per sample. Timed segment ends can split a render block.

## Experiments

Prepare scores A and B, set a baseline duration and choose either a fixed arm or **Randomize A/B on start**. The baseline plays the underlying instrument without score layers. Randomization chooses an arm independently per run. For a controlled comparison, keep the underlying instrument preset, hardware route and acquisition conditions consistent.

After STOP, open **Experiments**. Select two recorded runs to compare baseline BPM, score BPM, within-run change, average SQI, valid-reading fraction and mean absolute light/brightness correlation. Add notes and a subjective rating. Browser-local IndexedDB stores the assigned score snapshot, initial instrument configuration, sample-clock transition events, audio sample rate, reported latency and 4 Hz observations. Logs also cover partial sessions that reached camera startup.

**Export biometrics CSV** includes relative milliseconds, segment, optical BPM, RMSSD, coherence, SQI, confidence, acquisition method, camera status and FPS, base beat and carrier settings, screen cadence, oscillator synchrony, cumulative score-mix peak, out-of-band flags and presentation-clock snapshot age. Missing values are empty. **Export experiment JSON** includes the score, provenance, events, notes and legacy session data.

The illumination diagnostic aligns a small rendered-overlay luminance sample with mean forehead RGB by camera timestamp and evaluates up to five seconds of pairs. A high correlation calls for comparison with a static-field baseline. Skin motion, real physiology and environmental light can also correlate. The diagnostic preserves original estimates. Frame cadence and software clock alignment describe browser behavior. Measuring physical audiovisual offset requires a microphone or electrical loopback plus a photodiode.
