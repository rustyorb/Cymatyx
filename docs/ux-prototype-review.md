# Interactive prototype review — recommended production direction

2026-11-29. Review of the uploaded Cymatyx-UX-prototypes.zip, its README, MIGRATION.md, results.json and 14 desktop captures at 1440x900. The owner reacted enthusiastically to the earlier Precision/Field visual concept. The following hybrid is Vera's recommendation, not an assertion of final owner approval.

## Direction

Use Field for Experience and Precision for Instrument, Composer, Experiments, Research and Settings. Unify navigation and transport across workspaces; do not make two separate apps or require a global theme switch. Reserve interference artwork for the actual field experience, not wallpaper behind administrative screens. Use restrained violet/amber illumination, graphite, dimensional controls and no cyan.

The prototype is a good information architecture and interaction reference, but its static artwork is not a production visualizer. Implement live geometry driven by actual oscillator/modulation state using the existing WebGL infrastructure where practical. Preserve the separate visual stimulus enable state; distinguish a diagnostic preview from delivered stimulation. No fabricated telemetry or unsupported EMG/torso tracking.

## Refinements

- Experience: keep the large field, compact optical telemetry/coach, preset shelf, effective settings and persistent transport. Keep browse/apply/running distinctions legible; do not require a score for ordinary sessions. Provide expandable direct controls and an immersive view with an accessible exit/stop.
- Instrument: use input → feedback → output, but avoid the prototype's small controls and large unused lower region. Give the real waveform/spectrum/stereo scope, camera ROIs, signal quality, feedback rule, carrier/beat, modulation, routing and mixer sufficient space. Preserve all current advanced controls through contextual inspectors.
- Composer: retain the timeline/inspector organization, but improve track height, time ruler, playhead and editing affordances. Use the production parameter registry and v1 schema, not the demo's reduced JSON.
- Experiments: use the run-first notebook, preserve legacy/partial sessions, timeline and export functionality, and distinguish experiment baseline from RSA baseline.
- Research and Settings: functional layouts driven by actual catalog/provider/device capabilities; illustrative placeholders do not become invented production data.
- Persistent transport: visible Stop from all workspaces. Preserve active session, camera, audio, voice, draft and assigned snapshot across navigation. Keep independent recording-player semantics explicit.

## Implementation recommendation

Upon owner approval, proceed with the staged migration in the prototype's MIGRATION.md, starting with navigation/transport and then Experience/Instrument. Reuse existing modules and state owners. Establish a git checkpoint and implement in reviewable stages. Verify each stage against the existing tests plus representative real-app journeys. Do not replace working engine code with prototype logic or fixture data. Preserve existing features, presets, protocol compatibility, device/provider configuration and existing operating behavior. Record unrelated discrepancies separately for explicit review.

Do not treat the AI draft demonstration as working AI integration. Connect the existing providers and validated production schema in its own stage, with review/edit/save/arm distinct from starting playback. Integrate the frequency catalog when available.

## Verification limits

The prototype reports 28 screenshots, successful isolated Chrome checks at 1440x900 and 1280x720, no blocked requests/page errors, and a narrow-width check. These are author-reported checks. Vera reviewed the archive documentation and 14 desktop renders, not an independent interactive runtime test. All biometrics, camera, sample records and AI proposals are explicitly illustrative; no actual audio, visual stimulation, camera or speech was exercised. The final hybrid and implementation authorization remain the owner's decision.
