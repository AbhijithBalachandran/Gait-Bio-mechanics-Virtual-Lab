# Changelog

All notable changes to KinetraxLearn are recorded here. Versions follow [Semantic Versioning](https://semver.org/).

## [1.2.0] — 2026-12-08

### Added
- **Missions and Workbench** page (`/studio`), opened from the lab home page.
  - **Signal Detective:** tune an initial-contact detector on a practice recording, lock the settings and score them on a separate transfer recording. Missed and extra events can be replayed. The best F1 per mission is stored on the device.
  - **Compare Trials:** change walking speed, sensor noise or external support one at a time; both trials share axes, time window and playback cursor.
  - **Wearable Workbench:** compare foot, shank and thigh IMUs and the combined heel and toe FSR signal with different detection rules, smoothing and minimum spacing. Also used in the course capstone.
  - **Classroom Challenge:** shareable codes and links (for example `KL1-IMPACTS-0071`) reproduce the same synthetic recordings; students can save an HTML report with plots, settings and scores.
  - **Timing Practice:** visual response cue with keyboard, mouse or touch; nothing is stored.
  - **Research Demo:** preview and export fictional study records (answered, interrupted and timeout examples). No student data is collected.
- Clickable and keyboard-navigable playback cursor on signal plots.
- HTML lab report export; Android file saving now supports HTML as well as CSV.
- Tests for classroom codes, mission scoring and transfer, study demo export and report escaping (15 tests in total).

### Changed
- The course capstone (Anti-Gravity Lab, final experiment) now uses the Wearable Workbench mission.
- Event matching reports which reference events were missed and which detections were extra.
- CSV and report downloads share one saving routine for web and Android.
- Responsive navigation and new Studio styles.
- Android `versionCode` 3, `versionName` 1.2.0.

### Removed
- Unrouted duplicate Module 1 experiment files (`src/modules/m1/`).
- Generated TypeScript output (`vite.config.js`, `vite.config.d.ts`, `tsconfig.tsbuildinfo`) from version control. Build info now goes to `node_modules/.tmp/`.

### Known issues
Scheduled for the 1.3.0 scientific correction release:
- Some teaching statements are incorrect (hip angle at initial contact, timing of peak hip flexion, cause of the first vertical force peak, use of "foot drop" for reduced knee flexion, stance change with speed, what an accelerometer measures).
- Simulated vertical ground reaction force does not average to body weight over a stride; the walk–run switch is a fixed speed rather than a Froude-number threshold; simulated strides have no stride-to-stride variability.
- With the heel and toe FSR selected, the default detector settings pass every mission, including the capstone.
- The stick-figure animation draws scaled-down joint angles.

## [1.1.0]

Public release with 31 experiments in eight modules, synthetic gait signals, CSV export, Android build and numerical regression tests.
