# Cymatyx interactive design review

[Download the standalone ZIP](https://github.com/rustyorb/Cymatyx/raw/refs/heads/design/interactive-ux-prototypes/design-review/Cymatyx-UX-prototypes.zip). Extract it and open **index.html** in a desktop browser. **Review.html** in the extracted folder presents a visual comparison and the screenshot gallery. The self-contained instrument opens offline without Node, a server, credentials or installation.

The **Precision** and **Field** buttons switch treatments in place. The six workspaces and their operating state are shared, so you can compare the same task or running score on either design. Precision uses a fixed rail, a gridded contour field and a bank of dimensional controls. Field uses horizontal navigation, an edge-to-edge interference image within the session surface, an overlaid recipe inspector and a horizontal preset shelf.

| Precision | Field |
|---|---|
| ![Precision idle experience](evidence/precision-1440-01-idle.png) | ![Field active experience](evidence/field-1440-02-active.png) |

## A five-minute review

1. In **Experience**, browse Coherence composition. Compare the preview with the effective-settings strip and transport. Click **Apply preset**, then **Start session**. Ask the demo coach about signal quality. The ordinary session path requires no score.
2. Open **Instrument** and change the carrier to 432 Hz using the numeric field or the dial. Inspect routing, then restore adaptive tuning. Switch to **Settings** while running and stop from its persistent transport.
3. In **Composer**, select a segment, add a visual layer and choose a point on the gain curve. Edit its time or value numerically. Save the draft, arm it and start. Rename the draft and check the older running name in the transport. Trial setup selects A/B assignment and an instrument-only baseline. The import/export buttons exchange the prototype’s illustrative JSON.
4. Open **Experiments**. Inspect a completed example and a partial example. Scrub the four traces, select a comparator, save an observation, and export demo CSV or run JSON. When a session is running, select Current session for live timeline inspection. Optical sample CSV is available in Instrument.
5. In **Research**, search for “somatic” and create an editable draft with its source. In Composer, **Propose with AI** illustrates a possible assistant flow. A local script proposes an example, which you inspect before accepting. Starting playback remains a separate action.
6. Switch treatments while a view or session is open. Compare the field area, readability, direct-control access and visibility of Stop at both desktop sizes.

## Scope of this review

The camera image is a generated fictional face. All biometrics, signal traces, recorded trials and behavioral feedback are illustrative fixtures. The clock, controls, drafts, browser-local persistence and exports operate inside the prototype. It requests no camera, microphone, audio device, hardware encoder, model endpoint or API key. No light stimulus or speech is played. The recording player has its own labeled status. Screen art is still and the central field leaves view when navigating away.

The proposed library, AI composer and trial data are representative slices. The production protocol and database remain unchanged. Read the [feature migration matrix, acceptance checks, known discrepancies and staged proposal](MIGRATION.md) before selecting a direction.

## Evidence and verification

### Visual review

| Element | Design choice after inspecting the rendered screens |
|---|---|
| Navigation | Precision keeps a vertical workspace rail. Field puts navigation above the surface and moves preset selection into a horizontal shelf. |
| Field | The gridded contour surface and the interference artwork are distinct stills. At taller desktop sizes the field expands vertically, keeping the applied settings and dials in view. |
| Sensors | The sample portrait uses forehead and both cheek regions. Each region scales with the displayed image. Idle and running fixture states have different readouts. |
| Controls | Carrier and beat have dimensional indicators, keyboard-operable ranges and labeled numeric alternatives. Violet marks selection; amber marks session and automation state. |
| Editor | Score lanes and automation share a time axis. The inspector provides numeric controls for the same points. The running name remains visible while the next draft changes. |
| Review copy | Titles identify workspaces and tasks. Data-source, modality and draft labels match the demo functions. The visual study’s unsupported EMG channel was excluded. |

The compact layout also received a 390 × 844 width/transport check in both treatments. The comparison table now scrolls inside the notebook on narrow screens.

The gallery covers Experience idle and active, Instrument, Composer, Experiments, Research and Settings in each treatment at **1440 × 900** and **1280 × 720**. Click any thumbnail in Review.html for the full capture. The browser checks exercise the packaged UI with an in-memory, asset-allowlisted HTTP origin and an isolated Chrome profile. The desktop in-app browser declined direct file-URL automation. Direct file launch in other browsers, physical devices, physiological performance and a full assistive-technology audit remain unverified.

The branch stores the editable HTML/CSS/JS sources here. To rerun the review harness with the repo’s existing Playwright dependency, run `node design-review/verify.cjs` from the project root. Set `CYMATYX_REVIEW_DIR` to an extracted package directory to verify the exact offline artifact. Rebuild the ZIP with `python design-review/package.py`.
