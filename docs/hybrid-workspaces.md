# Cymatyx production workspace review

The migration starts at `2a92036`, the revision containing [Vera’s prototype review](ux-prototype-review.md). The six workspaces share a session transport and use the existing acquisition, audio, voice, score and recording engines. The graphite chassis, violet displays and amber readouts carry through the editor and notebook.

## Field and Precision

| Workspace | Production capture | Interaction to review |
|---|---|---|
| Experience | [Field preview](readme/hybrid/experience.webp) · [Running score overlay](readme/hybrid/output.webp) | Browse a preset, apply it, inspect effective frequencies and toggle visual output. Enter immersive view and leave with Escape or its exit button. |
| Instrument | [Control surface](readme/hybrid/instrument.webp) · [Live stereo scope](readme/hybrid/instrument-live.webp) | Switch between pulse, spectrum and stereo phase. The camera shows its actual acquisition state. Tune a carrier, route a frequency or open an actuator inspector. |
| Composer | [Timeline and automation editor](readme/hybrid/composer.webp) | Select a lane, choose a parameter, click its graph and commit a keyframe. Numeric entry and dials share the production registry. Changes during playback affect the next draft. |
| Experiments | [Run and timeline](readme/hybrid/experiments.webp) · [Analysis and annotation](readme/hybrid/analysis.webp) | Select a run once to inspect its traces, RSA swing, score baseline, coverage, events and exports. Legacy records use their stored biometric series. |
| Research | [Frequency banks](readme/hybrid/research.webp) | Search bank names, Hz and source references. Select delivery and review a v1 proposal in Composer before saving to A or B. |
| Settings | [Device and provider controls](readme/hybrid/settings.webp) | Select a camera, test speech, configure the model provider or change coach cadence. The shared transport can stop the session here. |

![The production Composer editing a visual layer and its scale automation](readme/hybrid/composer.webp)

The field is visible in Experience and as a smaller diagnostic display in Instrument. The worklet supplies its phase during output. A stationary rendering identifies the configured carrier while the screen is off. The existing scored GLSL layers composite over the field when enabled. The independent recording player can also play with the camera off. Its pause control follows playback across workspaces.

The Research library currently contains 113 entries across ten built-in banks, including values shared by multiple banks, and eight protocol source records. The forthcoming comprehensive frequency database has no supplied schema or data in this revision. Bank drafts carry their actual source group, destination parameter and resolved Hz.

## Review stages

| Stage | Change |
|---|---|
| `c778a3b` | Shared transport, hash navigation, optical and voice state continuity |
| `1272747` | Field and Precision workspaces, preset shelf, optical readouts and live tuning |
| `c3ac1d9` | Score timeline, arrangement controls and full layer inspector |
| `7ed9658` | Single run index and legacy, ordinary and scored timelines |
| `d3a6c55` | Provider-generated and frequency-bank proposals with independent review, save and arm |
| `7f89545` | Antialiased GPU contours with a canvas fallback, rendered stereo and modulation previews, automation cursor, signal-quality plots, device-start snapshot assignment and viewport checks |

## Verification

- The production build completed with TypeScript and Vite. Vite reported its advisory on the main bundle exceeding 500 kB before gzip.
- 144 Vitest tests passed. Coverage includes optical acquisition on synthetic signals, calibration and delay logic, synthesis, score snapshots, decoder behavior and proposal validation.
- 14 Playwright journeys passed in installed Chrome. They exercise session continuity, Stop on all six routes during startup, failure cleanup, real AudioWorklet output, WebGL overlay, both light decoders, typed and dictated questions, proposal rejection and acceptance, legacy run inspection, score editing during playback and recorded exports.
- All six production workspaces were opened at 1440 × 900, 1280 × 720 and 390 × 844. The 18 viewport checks found no page exceptions or document overflow, and the session control remained in view. [Compact desktop captures](readme/hybrid/desktop-review.webp) · [Narrow-screen captures](readme/hybrid/mobile-review.webp)
- The gallery uses a fresh browser profile and Chromium’s generated camera source. The stereo phase display and beat/carrier traces are instrument output from an actual partial session. The green camera image is the test device. Missing pulse, RSA and SQI values remain blank. Provider-response tests used controlled HTTP responses. Physical audiovisual timing, measurements on a person, hardware glasses and live cloud-provider inference require separate validation.

The original review flags the default SQI branch threshold and the consent/reduced-motion behavior for a separate operating-policy decision. This migration retains the existing behavior of both. [Original review](ux-prototype-review.md)
