# Teacher guide

KinetraxLearn teaches gait biomechanics and wearable gait sensing with simulated signals, plus a small set of measured recordings. It runs in a browser or as an Android app, works offline, and stores progress only on the device. It is a teaching model: read `MODEL.md` §11 (limitations) before using it to make any quantitative claim.

## 1. Learning outcomes by module

| Module | Level · time | After the module, students can… |
|---|---|---|
| M1 Gait Fundamentals | UG · 45 min | Name the gait-cycle phases and their timing (stance ≈ 60–62%, double support ≈ 20–24% of the stride at comfortable speed); explain how speed changes stance, swing and double support; compute step length, stride length, cadence and speed and explain the walk–run limit (Froude number). |
| M2 Joint Biomechanics | UG · 50 min | Describe sagittal hip, knee and ankle motion through the cycle; recognise how ankle conditions (restricted dorsiflexion, plantarflexor weakness, foot drop, steppage) change angles, moment and power; read angle–angle diagrams. |
| M3 Ground Reaction Forces | UG · 40 min | Explain the double-hump vertical force, why it averages body weight over a stride, how speed and body mass change it, and the braking–propulsion pattern of the anteroposterior force. |
| M4 IMU Sensor World | UG+PG · 75 min | Explain that accelerometers measure specific force (a − g) and gyroscopes angular velocity; compare foot, shank and thigh signals; describe drift, filtering delay and complementary-filter fusion. |
| M5 FSR Foot Pressure Lab | UG+PG · 60 min | Follow force → resistance → voltage → ADC counts; explain saturation, hysteresis and calibration; time heel-strike and toe-off from heel and toe sensors. |
| M6 Gait Event Detection | PG · 60 min | Build threshold and peak detectors; evaluate them against a reference with precision, recall, F1, timing error and bias; segment strides and compare algorithms on pathological gait. |
| M7 Pathological Gait | PG · 65 min | Relate Parkinsonian, hemiplegic and antalgic patterns to their causes and their signatures in timing, symmetry and variability; classify unseen cases with an explicit rationale. |
| M8 Anti-Gravity Lab | PG · 55 min | Apply dynamic similarity to predict walking in reduced gravity; reason about body-weight-supported rehabilitation; combine sensors and detectors in a capstone. |

Most experiments follow the sequence context → materials → protocol → predictions → results → reflection → summary. Predictions are recorded before the result is shown, so they can be discussed in class.

## 2. Suggested sequences

| Course | Sequence | Contact time |
|---|---|---|
| Introductory biomechanics (UG, 2 × 2 h) | M1 → M2 → M3; Studio: Tap the Contact, Compare Trials | 4 h |
| Wearable sensors (UG/PG, 3 × 2 h) | M1 (E1–E2) → M4 → M5 → M6; Studio: Sensor Mounting, FSR Bench, Two Clocks, Sampling Rate, Signal Detective | 6 h |
| Clinical gait analysis (PG, 3 × 2 h) | M2 → M3 (E3) → M7; Studio: Real Recordings, Agreement & Reliability | 6 h |
| Capstone project (PG) | M6 → M8 E3; Studio: Wearable Workbench, Your Data (students' own sensor recordings) | 2–4 weeks |

## 3. Running a class session

- **Same case for everyone.** Studio → Classroom Challenge creates a code or link that reproduces the same synthetic case on every device, so results are comparable and can be discussed together.
- **Reports.** Students can save an HTML lab report from each experiment's summary (steps, scores, predictions) and from missions and the classroom challenge (plots, settings, scores). Ask them to submit the file.
- **Open all modules.** On the Dashboard, *Progress tools* lets a teacher or student open every module without completing the previous ones, for demonstrations or revision.
- **Progress backup.** The Dashboard can export and import progress as a file, for example when a student changes device.
- **Accessibility.** The lab follows the operating system's reduced-motion setting, uses standard keyboard-operable controls, gives plots text labels, and passes automated axe checks. A full keyboard and screen-reader audit has not been done yet, so check with students who use assistive technology before assessed use.

## 4. Marking guidance for lab reports

| Criterion | Excellent | Adequate | Needs work |
|---|---|---|---|
| Method (25%) | Settings, sensor and data source stated; one variable changed at a time | Settings stated | Settings missing or several changed at once |
| Results (30%) | Values with units, plots labelled, metric chosen to fit the question (e.g., F1 and timing error for detection) | Values with units | Values without units or wrong metric |
| Interpretation (30%) | Links the result to the mechanism (e.g., stance shortening on a painful side) and to sensor limitations | Describes the result | Restates numbers only |
| Limitations (15%) | Notes that the data are simulated, what the model leaves out (`MODEL.md` §11) and why one recording cannot support a diagnosis | Mentions simulation | No limitations |

Scores and XP in the app reward completion and accuracy within the app; they are not a validated assessment and should not be used alone for grades.

## 5. Using the lab for research

Research Mode is off by default and records nothing until a participant enrols with a study code and consents. Use it only with ethics approval and the documents in `docs/research/` (protocol, information sheet, consent form, content-validity form).
