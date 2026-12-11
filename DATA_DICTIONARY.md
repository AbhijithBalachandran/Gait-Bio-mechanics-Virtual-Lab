# KinetraxLearn Data Dictionary

Formats of every file KinetraxLearn writes or reads. All files are created on the learner's device; the app sends nothing to a server. Model details are in [MODEL.md](MODEL.md).

## 1. Simulated gait recording (CSV)

Saved from the sensor-placement (Materials) step as `synthetic-gait-<pattern>.csv`. Comma-separated, UTF-8, CRLF line endings, one header row, one row per sample. Every value is simulated. The `cycle_fraction` column identifies KinetraxLearn exports when files are re-imported.

Axes: the inertial sensor is on the **left** foot, shank or thigh as chosen; X points forward along the segment, Z along the segment upward (perpendicular to the sole for the foot), Y mediolateral. Angles: flexion and dorsiflexion positive. Mediolateral force: medial positive for each foot.

| Column | Unit | Description |
|---|---|---|
| `sample_index` | — | Sample number from 0 |
| `time_s` | s | Time since the first left initial contact |
| `acc_x_m_s2`, `acc_y_m_s2`, `acc_z_m_s2` | m/s² | Left-segment accelerometer specific force (reads +9.81 on Z when still and level). Y is illustrative. |
| `gyro_x_deg_s`, `gyro_y_deg_s`, `gyro_z_deg_s` | °/s | Left-segment angular velocity. Y is sagittal rotation; X and Z are illustrative. |
| `right_acc_x_m_s2`, `right_acc_z_m_s2` | m/s² | Same placement on the right limb |
| `right_gyro_y_deg_s` | °/s | Right-limb sagittal angular velocity |
| `fsr_heel_relative`, `fsr_toe_relative` | relative units | Left insole response: load on the sensor area ÷ body weight, saturating at 1.2. Not calibrated force. |
| `right_fsr_heel_relative`, `right_fsr_toe_relative` | relative units | Right insole response |
| `hip_angle_deg`, `knee_angle_deg`, `ankle_angle_deg` | ° | Left joint angles |
| `right_hip_angle_deg`, `right_knee_angle_deg`, `right_ankle_angle_deg` | ° | Right joint angles |
| `foot_angle_deg` | ° | Left foot pitch relative to the ground (toes up positive) |
| `grf_vertical_n`, `grf_ap_n`, `grf_ml_n` | N | Left ground reaction force: vertical, anterior–posterior (forward positive), mediolateral |
| `right_grf_vertical_n`, `right_grf_ap_n`, `right_grf_ml_n` | N | Right ground reaction force |
| `com_acc_z_m_s2` | m/s² | Vertical centre-of-mass acceleration, (F_left + F_right)/m − g |
| `ankle_moment_n_m_kg` | N·m/kg | Left internal ankle moment from planar inverse dynamics (plantarflexor positive) |
| `ankle_power_w_kg` | W/kg | Left ankle power (positive = generation) |
| `left_contact`, `right_contact` | 0 or 1 | Simulator's contact reference (1 = foot on the ground) |
| `cycle_fraction` | 0–1 | Position within the current left stride |

## 2. Progress file (JSON)

Saved from **Dashboard → Your progress** as `kinetraxlearn-progress.json`. Restoring validates every field and replaces anything malformed with its default.

| Field | Type | Description |
|---|---|---|
| `app` | string | Always `KinetraxLearn` |
| `schema` | number | File format version (1) |
| `exportedAt` | ISO 8601 date-time | When the file was saved |
| `xp` | number ≥ 0 | Experience points; `level` and `levelTitle` are recomputed from it on import |
| `completedExperiments` | string[] | Experiment IDs completed |
| `earnedBadges` | string[] | Badge IDs earned |
| `experimentScores` | object | `{ experimentId: { stepId: score 0–100 } }` |
| `completedSteps` | object | `{ experimentId: stepId[] }` |
| `predictions` | object | `{ experimentId: { questionId: { answer, correct } } }` |
| `simulationInputs` | object | `{ experimentId: subject settings }` (height, mass, sex, age, distance and so on) |
| `missionBest` | object | Best points per mission or Studio activity (`impacts`, `weak`, `mixed`, `lab-tap`, `lab-sync`, …) |
| `sensorPlacements` | object | `{ sensorId: zoneId }` from the sensor-placement step |
| `openAllModules` | boolean | Whether module locks are lifted |

## 3. Mission and Studio reports (HTML)

Self-contained HTML pages with a settings table and an embedded PNG of the plot. Values are escaped; no scripts are included. The detector report records: challenge code, case, sensor, rule, threshold, hysteresis, smoothing, spacing, points, F1, precision, recall, timing error, timing bias, matching window, and the times of missed and extra events.

## 4. Research mode study file (CSV)

Saved from **Studio → Research Mode** as `kinetraxlearn-study-<code>.csv` by an enrolled participant. Nothing is recorded unless the participant has entered a study code and consented on the device; withdrawing deletes the record. One row per event.

| Column | Type | Description |
|---|---|---|
| `schema_version` | number | 2 (version 1 predates enrollment and assessment identifiers) |
| `enrollment_id` | string | Enrollment associated with the event |
| `session_id` | string | Concept-test attempt ID. The started row opens an attempt and the total row completes it. Empty for older records. |
| `participant_code` | string | Study code entered by the participant (3–20 capitals, digits or hyphens); no names |
| `arm` | `summary` or `replay` | Randomly allocated mission feedback view |
| `consent_version` | string | Version of the information sheet agreed to |
| `time` | ISO 8601 | When the event happened (device clock) |
| `type` | string | `enrol`, `step-attempt`, `question`, `mission`, `activity`, `assessment` or `questionnaire` |
| `context` | string | Experiment ID, mission code (e.g. `KL1-MIXED-0703`), `lab-<activity>`, `concept-test-pre` / `concept-test-post` / `concept-test-delayed` or `sus` |
| `item` | string | Step ID, question ID, `practice` / `transfer` / `hint` (hint opened; no score), test item ID, `started` or `total` |
| `score` | number | 0–100 (steps, missions, activities, test total), 0 or 1 (test item) or SUS score |
| `correct` | true / false | Passed the step's minimum score; question answered correctly (use attempt to identify first attempts; schema 1 encoded full credit instead); mission points ≥ 75; test item correct |
| `attempt` | number | Attempt number for steps; tries used for questions |
| `duration_ms` | number | Time on the step attempt or the whole test |
| `detail` | JSON string | Extra fields: detector settings, F1, timing error and feedback view for missions; answer, mode and hintUsed for questions; SUS responses |

The synthetic example under **See what a study file looks like** uses an older demonstration format (`dataset` = `SYNTHETIC_DEMO`).

## 5. Measured insole recordings (JSON)

`public/data/gaitpdb/` holds 16 excerpts from the PhysioNet *Gait in Parkinson's Disease* database (ODC-By 1.0; see `ATTRIBUTION.md`), generated by `tools/datasets/gaitpdb.py`. `index.json` lists each recording's `id`, `group` (`control` or `parkinsons`), `sex`, `age`, `height_m`, `mass_kg`, `speed_m_s` and `hoehnYahr`. Each `<id>.json` adds `sampleRate` (100 Hz), `startTime_s`, `source` (original file) and `channels` in newtons: `leftTotal`, `rightTotal`, `leftHeel` (sensor 1), `leftToe` (sensor 8), `rightHeel`, `rightToe`.

## 6. Importing your own recording (CSV)

**Studio → Your Data** reads a delimited text file (comma, semicolon or tab) with one header row, up to 200,000 rows and 20 MB. Choose a time column in seconds (the sample rate is taken from the median interval) or type the sample rate. Times must increase strictly. Missing signals and gaps longer than 1.5 median sample intervals split the recording. Events are detected within continuous segments, and intervals use observed timestamps when supplied. Semicolon files may use a decimal comma. The file is read in the browser only.
