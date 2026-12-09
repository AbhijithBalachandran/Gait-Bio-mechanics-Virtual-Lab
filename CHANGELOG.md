# Changelog

All notable changes to KinetraxLearn are recorded here. Versions follow [Semantic Versioning](https://semver.org/).

## [2.3.0] — 2026-12-09

### Added
- Mission case files and one hint per mission. Opening a hint is logged in Research Mode; it does not change points.
- Battery and storage budget in Studio → Sampling Rate, with editable assumptions.
- One data-source note at the top of every experiment.

### Changed
- The event-detection threshold slider shows its unit.

## [2.2.0] — 2026-12-09

### Added
- Steppage gait as a fifth ankle condition (foot drop with extra hip and knee lift in swing); the ankle experiment accepts tied answers.
- Stance symmetry ratio and log asymmetry beside the symmetry index for measured recordings.
- Lab report export (HTML) from every experiment summary: steps, scores and predictions.
- Automated accessibility tests (axe-core) for every page, experiment and Studio activity, run in CI.
- Teacher guide (`docs/teacher-guide.md`) and contributor guide (`CONTRIBUTING.md`).

### Fixed
- Unlabelled charts, sliders and selects, and an invalid ARIA label on the mystery-gait progress indicator.
- README described the old Research Demo; it now describes Research Mode.

## [2.1.0] — 2026-12-09

Research infrastructure release.

### Added
- **Research Mode** (Studio): opt-in enrolment with a study code and consent; random allocation to summary or annotated-replay mission feedback; attempt-level logging of steps (including failed attempts), questions, missions and activities on the device only; study-file export; withdrawal deletes the record.
- Fifteen-item concept test used as pre-test and post-test, and the System Usability Scale.
- Study documents in `docs/research/`: protocol for a randomised comparison of feedback views, participant information sheet and consent templates, expert content-validity form, and related-work and positioning notes with verified references.
- `CITATION.cff` and `.zenodo.json` for archiving releases.

## [2.0.0] — 2026-12-09

Real-data and validation release.

### Added
- **Real Recordings** Studio activity with measured insole data from 8 older adults and 8 people with Parkinson's disease (PhysioNet *Gait in Parkinson's Disease*, ODC-By 1.0): explore recordings with stride-time and swing-time variability, stance symmetry and heel-unloading timing, or classify hidden-label cases. Turn strides are excluded automatically.
- Reproducible data pipeline `tools/datasets/gaitpdb.py` (checksum-verified download and conversion) with attribution.
- Validation (`npm run validate`, reports in `docs/validation/`): vertical-force shape, stance and cadence against the measured insole data; joint angles and force-plate force against the OpenSim gait2354 example trial; sagittal gyroscope signals against an OpenSim virtual IMU computed from that trial (`tools/opensim-pipeline/virtual_imu.py`).
- Ankle moment and power from planar inverse dynamics, shown in the ankle experiment and exported in the CSV.

### Changed
- Baseline stance is 62% of the stride (Perry and Burnfield) instead of 60%; both validations showed stance about 3.5 points too short. Teaching values updated to 60–62% stance and 20–24% double support.
- Cadence at a given speed no longer depends on age (Oberg et al. 1993); age shortens only the preferred step. Version 1.4.0 overestimated cadence by about 15 steps/min for older adults.

### Breaking
- Simulated recordings differ from 1.x for the same inputs (stance, cadence and new channels), so exported CSVs and saved mission references change.

## [1.4.0] — 2026-12-09

Experimental credibility release.

### Added
- Studio activities:
  - **Tap the Contact** replaces Timing Practice: tap along with the walker at each left-foot contact across four levels; scores report hits, timing error and early/late bias.
  - **Sensor Mounting**: see axis mixing from tilted or turned IMUs, estimate a hidden tilt from the foot-flat reading and correct it.
  - **FSR Bench**: force → resistance → voltage → ADC counts, saturation, loading/unloading hysteresis and the resulting calibration error.
  - **Two Clocks**: a clock offset between left and right sensors creates false step-time asymmetry; estimate the offset and realign.
  - **Sampling Rate**: sample a contact at 25–500 Hz against a 1000 Hz reference with adjustable sample timing.
  - **Agreement & Reliability**: Bland–Altman bias and limits of agreement, ICC(2,1), SEM and minimal detectable change across ten simulated participants and two sessions.
  - **Your Data**: import a CSV recording on the device, choose columns, detect events and compute stride times; plots are labelled *Measured data*.
- Ankle experiment now compares a typical ankle, a stiff ankle, weak calf muscles and foot drop instead of scaling the angle trace.
- Dashboard progress tools: save progress to a file, restore it, reset it, and open every module without completing the previous one (for postgraduate students and instructors).
- `DATA_DICTIONARY.md` describing every exported and imported file.
- Render tests for every experiment step and Studio activity; tests for the analysis helpers (including the Shrout and Fleiss ICC example), CSV import and saved-progress recovery (35 tests).

### Changed
- Saved progress is validated field by field when loaded or imported; malformed fields fall back to defaults.
- Right-side traces are drawn dashed so left and right can be told apart without colour.
- The Android file saver also accepts JSON (progress files).

## [1.3.0] — 2026-12-09

Scientific correction release. Model details and sources are in [MODEL.md](MODEL.md).

### Changed — simulation engine
- One bilateral time base drives every channel; parameters are internally consistent (tested).
- Left plus right vertical force now averages exactly body weight over each stride, and braking and propulsive impulses cancel. The force curve changes shape with speed (higher peaks, deeper valley) instead of being scaled uniformly, and loading ramps follow each foot's double support.
- Walking is limited by the Froude number (Fr ≤ 0.5) instead of a fixed 3 m/s switch, so the limit is about 2.1 m/s on Earth and 0.85 m/s on the Moon. Running is no longer simulated. Walking never has a flight phase.
- Stance shortens by about 0.3 percentage points per 0.1 m/s, following measured data; ageing now reduces step length by about 1.4% per year after 62.
- Stride times vary from stride to stride (about 1.5% CV by default, higher for Parkinsonian and hemiparetic patterns).
- Left/right step-time and step-length asymmetry; pathology severity (mild, moderate, severe) and selectable affected side; pattern-specific joint changes (flexed posture, stiff knee, foot drop, reduced push-off).
- Foot, shank and thigh sensor signals are derived from the joint angles: specific force f = Rᵀ(a − g) and angular velocity from segment rotation, with the foot held flat on the ground in mid-stance. New sensor imperfections: misalignment, mounting yaw, bias, bias drift, saturation, resolution, configurable sample rate.
- New exported channels: right-foot IMU and insole signals, right AP and ML forces, foot angle and centre-of-mass vertical acceleration.
- The step-length sex factor that double-counted height was removed; the input is now called `sex` (older saved inputs using `gender` are still read).

### Changed — teaching content
- Corrected: hip angle at initial contact (about 30° flexion), timing of peak hip flexion (late swing), cause of the first vertical force peak (weight acceptance, not heel impact), reduced swing knee flexion (stiff-knee gait, not foot drop), stance change with speed, and what an accelerometer measures (specific force).
- Removed unsupported numbers (hip energy share, Achilles energy per step, female step-length percentage) and replaced questions that tested the simulator's own settings with questions about physiology and measurement.
- "Heel strike" is replaced by "initial contact" where the event is meant.

### Changed — missions and gamification
- Mission trials have at least 20 contacts. Artifacts scale with each sensor. The insole now has realistic faults (cable-flex spikes, insole slip, connector dropouts, drift), which closes the exploit where the default FSR setting passed every mission and the capstone.
- Detectors gain hysteresis; results show precision, recall, F1, timing error, timing bias and filter delay; mission points combine F1 with timing accuracy. Earlier personal bests were stored as F1 and may be higher than new scores.
- Mystery gait cases are generated from the engine with the diagnosis hidden; students calculate the symmetry index and stride-time CV themselves.
- The gravity lab asks for Froude numbers and walk/run predictions instead of copying the displayed gravity.
- The algorithm showdown scenarios now have different winning detectors.
- Quiz options are shuffled for each attempt. Reading steps earn 20% of their XP; level thresholds were rescaled so every level is reachable.

### Changed — interface and accessibility
- The stick figure draws the true joint angles and foot pitch (previously scaled down by up to half).
- Insole sensors are placed on the same foot whose signals are shown.
- Every plot is labelled *Simulated data*; left and right traces can be drawn with different line styles.
- Reduced-motion preference is honoured (animations pause and pulsing indicators stop).

### Removed
- Unused simulators with incorrect physics (`simulateFSR`, which scaled cadence the wrong way with gravity; `calibrateFSR`, which was linear in resistance) and unused helpers in `gaitPhysics.ts` and `imuSimulator.ts`.
- Unused stored gait summary in saved progress.

### Added
- `MODEL.md` documenting every equation, parameter, source and limitation.
- 28 regression tests, including body-weight force balance, no flight in walking, the Froude limit, gyroscope-to-foot-angle consistency, pathology side and severity, and the FSR capstone exploit.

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
Fixed in 1.3.0:
- Some teaching statements are incorrect (hip angle at initial contact, timing of peak hip flexion, cause of the first vertical force peak, use of "foot drop" for reduced knee flexion, stance change with speed, what an accelerometer measures).
- Simulated vertical ground reaction force does not average to body weight over a stride; the walk–run switch is a fixed speed rather than a Froude-number threshold; simulated strides have no stride-to-stride variability.
- With the heel and toe FSR selected, the default detector settings pass every mission, including the capstone.
- The stick-figure animation draws scaled-down joint angles.

## [1.1.0]

Public release with 31 experiments in eight modules, synthetic gait signals, CSV export, Android build and numerical regression tests.
