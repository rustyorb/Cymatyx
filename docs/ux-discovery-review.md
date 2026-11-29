# UX discovery review — next assignment

2026-11-29. Review of the owner's uploaded discovery package for revision 7e2eeda. Companion to [UX direction](ux-direction.md). This is a design recommendation, not authorization to implement a production redesign.

## Findings accepted

Use A (Field and presets), B (Signal path), and C (Session notebook) as complementary workspace structures, not competing whole-app designs. The discovery's reported 2,257 px collapsed and 4,803 px expanded Instrument height at 1440x900, preset chooser at y=1131, and absent Stop in Settings establish a real navigation problem. Preserve the existing running-score snapshot and draft independence demonstrated in the walkthrough.

## Visual review

The supplied A/B/C screenshots are useful information-architecture studies but not approved visual designs. Their nearly black flat surfaces, oversized editorial titles, sparse panels, repeated static field art and generic text controls make them look like an editorial dashboard. The current application's violet illuminated controls and field already convey more instrument character in some respects. Do not regress that character or simply implement the study CSS.

- A: keep the preset library, effective settings and large field together. Distinguish browsing, applied and running state. Make camera status, actual measurement quality and a compact coach interaction visible without crowding the field. Offer direct manual controls and a route to composer; do not require a score to start.
- B: retain input → feedback → output as the organizing principle. Make the path visibly connected, with actual camera/ROI preview, waveform, BPM/RMSSD/coherence/SQI, feedback rule and live output readouts. Make carrier/beat knobs, gain, visual rate and manual/adaptive status operable rather than merely decorative. Use inspectable routing and advanced controls.
- C: organize around recorded runs first, with prepare/observe/review as contextual workflows. Show partial and completed runs, coverage, baseline types, available analyses and comparisons. Retain all timeline and export functions. Do not make preparation a prerequisite for ordinary sessions.
- Composer: the discovery did not supply a dedicated composer visual study. Provide a real multitrack timeline, segment arrangement, parameter inspector and editable automation, with numeric alternatives. Research and Settings also need coherent layouts.
- Persistent transport: show current session, elapsed time, state, start/stop as applicable and relevant output status across workspaces. Do not claim global mute or metering covers the independent recording player unless routing is actually unified. Specify display behavior when navigating away.

## Next Codex assignment — design prototype pass only

1. Preserve the clean current baseline and existing production behavior. Do not modify production source during this assignment.
2. Build a standalone, non-production interactive prototype using the complementary A/B/C organization. Include Experience idle and active states, Instrument, Composer, Experiments, and representative Research and Settings screens. Use explicitly illustrative data and no actual stimulus playback in the prototype.
3. Explore two genuinely different visual treatments of the same workflows: (i) modern luminous precision instrument, with dimensional controls and restrained violet/amber illumination; (ii) immersive field-led instrument with integrated compact telemetry and control surfaces. No cyan, no vintage rack imitation, no generic admin dashboard, no excessive sci-fi decoration. Design the screen first; component kit later.
4. Prioritize hierarchy, state legibility, actual operating affordances and a substantial field, not oversized headings or empty space. Show camera preview, coach interaction, preset/effective settings, running versus draft context and accessible transport. Include AI-assisted draft composition as a clearly proposed workflow, not a claim it already works.
5. Demonstrate realistic click-throughs at 1440x900 and 1280x720: choose/apply/start/stop; navigate while running; manual tuning; edit and save a draft; inspect a run. Capture screenshots for both treatments. Package prototypes and evidence in a ZIP or shareable GitHub branch so review is possible without access to the owner's Windows filesystem.
6. Present a feature migration matrix and staged implementation proposal. Await owner approval before production coding.

## Separate findings, not scope expansion

Discovery reports an SQI branch default of 60 against a 0–1 domain, inconsistent with the composer guide. Log as a specific functional bug with metric-aware defaults/units and regression tests proposed; do not silently reinterpret stored protocols. Also record the discrepancy between existing documented screen-consent/reduced-motion requirements and current behavior for explicit review, independently of the visual design. No unrelated changes to stimulation behavior, availability or policies are authorized by this brief.

## Evidence limitations

The report used a disposable Chrome profile and test camera; physical pulse lock, physiological calibration and external light hardware were not verified. The supplied visual studies are static, not proof of working controls. This review examined the report, comparison and individual 1440x900 concepts plus the current entry capture; it is not an independent runtime test or exhaustive inspection of every capture. Exact visual direction remains subject to owner approval.
