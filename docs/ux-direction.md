# Cymatyx — UX direction and implementation brief

Updated 2026-11-29. This document defines the next design exploration, not an instruction to rewrite the working engine. Read alongside [PRODUCT.md](../PRODUCT.md) and [session protocol](session-protocol.md).

## Intent

Cymatyx is an AI-assisted, closed-loop multimodal entrainment instrument for personal exploration. It should be inviting to operate, visually alive, technically transparent, and capable of deep manual experimentation. The user should not need to construct a multitrack score or understand oscillator mathematics to begin a session.

Keep the full capability of the existing instrument. Complexity belongs in the engine and in progressively disclosed controls, not in the default workflow. The original rack treatment and the later Figma component kit are references, not requirements. Do not simply reskin the existing long page.

## Observed current state

The main application currently exposes Instrument and Settings in src/App.tsx. src/ui/rack/Rack.tsx renders transport, telemetry, camera, session design, composer, frequency controls, visual entrainment, mixer, timeline, experiment log and voice console in one workbench. The result is feature accumulation without adequate information architecture.

The composer already has a versioned protocol format, multitrack synthesis, automation, branching and experiment support; see src/composer/protocol.ts and docs/session-protocol.md. Existing AI coach code is in src/voice and frequency command handling is in src/synth/frequency.ts. Inspect actual implementations before assuming any feature is missing or complete.

## Proposed workspace model

These names are working labels, not final branding. Validate them with the owner before implementation.

| Workspace | Primary job |
| --- | --- |
| Experience | Choose a goal or preset, describe a desired session, preview its settings, start and monitor it with minimal friction. |
| Instrument | Operate audio, visual, biometric and available tactile controls directly, including advanced parameters on demand. |
| Composer | Author and edit multitrack protocols, automation, segment sequences and conditional transitions. |
| Research | Search the forthcoming frequency/effect inventory, inspect provenance and turn compatible findings into draft recipes. |
| Experiments | Review recordings, compare runs, inspect signal quality, add observations and export data. |
| Settings | Devices, providers, model selection, speech, acquisition and application configuration. |

Keep transport and meaningful session status accessible across workspaces. Changing views should not restart acquisition, discard edits, interrupt audio, or alter the selected protocol. Make current draft versus currently running session unambiguous. Provide direct navigation from a preset to its editable composition.

## Principal workflows

1. Open app → select an existing preset or describe a desired session → review modality choices and duration → start → observe the session → stop → review.
2. Open Instrument → adjust carrier, beat, modality, gain and visual parameters directly → inspect actual output and biometric quality → save as a custom preset.
3. Open Composer → load a score or add layers → edit segment and automation parameters → inspect preview → arm or save → run.
4. Open Research → search by frequency, modality, claimed effect or evidence → inspect source and delivery method → create an editable draft.
5. Open Experiments → select runs → compare like-for-like baseline and session measurements → export or annotate.

## AI interaction

The coach and composer serve distinct roles. The coach speaks about actual session state and responds to questions. A proposed AI composition workflow should translate natural-language intentions into validated, inspectable protocol drafts using the existing schema and parameter registry. Let users review, edit, save and explicitly start a draft. Do not invent sensor readings, research sources or supported parameters. Retain local/offline operation and existing provider configuration. Do not imply this workflow is already implemented.

## Visual direction

Modern instrument-grade interface with a compelling central visual field, dark graphite surfaces, restrained amber/violet or other approved luminous accents, dimensional controls where they improve usability, readable numeric values and strong hierarchy. No cyan. Avoid faux vintage racks, generic card dashboards, sterile clinical screens and gratuitous sci-fi decoration. All indicators and controls must reflect real state or real functionality. The visual field should be a first-class experience, not a tiny panel buried beneath forms. Use mock data only in explicitly identified design prototypes.

Start with full-screen compositions at common desktop resolutions; establish navigation, primary actions, and information hierarchy before building a component kit. Produce multiple materially different design alternatives for owner review. Do not presume that changing colors or typography fixes the workflow.

## Development boundary

Codex owns all application implementation. Product/UX documentation and guidance may be maintained separately. Preserve existing behavior, presets, protocol compatibility, acquisition, speech, settings, and existing safety/accessibility behavior during presentation changes. Do not introduce unrelated operating-policy changes or remove existing features in the name of simplification. Report specific concerns separately. Keep research evidence metadata distinct from claims about demonstrated outcomes.

## Next assignment: read-only UX discovery

Before changing the app, run the actual current build, capture each principal screen and expanded panel at desktop size, and document existing workflows and controls. Inventory every implemented feature, its location, state dependencies and relevant source modules. Identify duplicated or inaccessible controls, confusing labels, scroll burden, navigation problems and places where the visible interface misrepresents real behavior. Produce an operator guide and a feature-to-workspace migration map. Compare the findings to this document. Present design alternatives and a staged migration plan for owner review before coding a redesign.

## Acceptance criteria for eventual redesign

- A new user can select and run an existing preset without entering the composer.
- All existing advanced controls remain discoverable and usable.
- The current stimulus, running state, acquisition quality and manual/automatic control are clear.
- Workspace transitions preserve live session state and drafts.
- Existing import/export, preset recall and experiment workflows remain compatible.
- The visual interface has a coherent approved direction and avoids cyan.
- Existing automated tests pass; representative user journeys are tested in the actual running app.

## Open decisions

Exact navigation labels, visual palette, screen layout, degree of skeuomorphism, and scope of AI session authoring remain design proposals. The owner selects the direction after seeing actual screen concepts. No application changes are authorized merely by this document.
