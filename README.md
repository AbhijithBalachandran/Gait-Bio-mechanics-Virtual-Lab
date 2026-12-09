# KinetraxLearn Virtual Gait Lab

KinetraxLearn is a browser and Android teaching lab with 31 interactive experiments. It covers gait fundamentals, joint kinematics, ground reaction forces, inertial measurement units (IMUs), foot pressure sensors, gait event detection, pathological gait patterns, and simulated changes in gravity. Learner progress is stored on the device.

The lab uses simulated walking data, labelled *Simulated data* on every plot. All signals come from one gait model in which the summed foot forces average body weight, walking is limited by the Froude number, and the sensor signals follow from the joint motion. [MODEL.md](MODEL.md) documents every equation, parameter, source and known limitation. The model has been only partly validated against measured gait data (see Validation below), so it is suitable for teaching but not for research measurement, diagnosis or rehabilitation decisions. The lab keeps progress from the earlier prototype under its original storage key and records new assessments separately.

## Run the web lab

[Open KinetraxLearn on GitHub Pages](https://abhijithbalachandran.github.io/Gait-Bio-mechanics-Virtual-Lab/).

With Node.js 20 or newer, run the following commands from this directory.

```sh
npm ci
npm run dev
```

Run `npm run lint` and `npm test` to check the source and replay the numerical regression cases. Use `npm run build` to create the web bundle. GitHub Actions publishes updates from `main` to the repository subpath. The Android wrapper uses the web bundle at the app root.

## Build the Android APK

Use JDK 21 and install Android SDK Platform 35. Set `JAVA_HOME` to the JDK and `ANDROID_HOME` to the Android SDK, or configure both through Android Studio. Then run the following from the project directory.

```sh
npm ci
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The installable debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. On Windows, run `gradlew.bat assembleDebug`. This build is intended for local testing and classroom pilots. A Play Store release requires separate release signing and an Android App Bundle.

## Missions and Workbench

Open **Missions** from the lab home page. Use standard keyboard navigation, mouse controls or touch. The playback slider and step buttons provide the same navigation as clicking or tapping the waveform.

- **Signal Detective.** Practice on a simulated case, lock a detector setup, and score it on a different recording. Inspect missed and extra events using their replay buttons. Results show precision, recall, F1, timing error and bias; mission points combine F1 with timing accuracy, and the best points for each mission are stored on this device.
- **Compare Trials.** Vary speed, sensor noise or external support one at a time. The trials share a time window, axes and playback cursor. The support comparison applies a simple force scaling with fixed motion.
- **Wearable Workbench.** Compare foot, shank and thigh IMUs and the combined heel and toe FSR signal. Change the detection rule, threshold hysteresis, smoothing and minimum spacing. Each sensor has realistic weaknesses, including insole slip, dropouts and drift. The same workbench is available in the course capstone.
- **Classroom Challenge.** Share a code or web link to reproduce the same synthetic case. Students can save an HTML report with plots, settings and scores. The Android APK uses the system file picker.
- **Tap the Contact.** Tap along with the animated walker at each left-foot initial contact, at four levels. Scores combine hits within ±150 ms and timing error, and report whether you tap early or late.
- **Sensor Mounting.** Tilt and turn a foot IMU to see how its axes mix, then estimate a hidden mounting tilt from the still foot-flat reading and correct it.
- **FSR Bench.** Follow force → resistance → voltage → ADC counts, see saturation and loading/unloading hysteresis, and work out how much a loading-curve calibration overestimates force while unloading.
- **Two Clocks.** A late clock on one foot's sensor creates false step-time asymmetry; calculate the apparent asymmetry and the clock offset, then realign the sensors.
- **Sampling Rate.** Sample the same contact at 25–500 Hz against a 1000 Hz reference and see timing resolution and lost impact peaks.
- **Agreement & Reliability.** Compare a detector with the reference across ten simulated participants (Bland–Altman bias and limits of agreement) and between two sessions (ICC, SEM and minimal detectable change).
- **Real Recordings.** Measured insole recordings from 8 older adults and 8 people with Parkinson's disease (PhysioNet, ODC-By 1.0). Explore stride-time and swing-time variability, stance symmetry and heel-unloading timing, or classify recordings with hidden labels.
- **Your Data.** Load a CSV recording from your own sensor; it is read on the device only. Choose the time and signal columns, detect events and compute stride times. Plots of imported files are labelled *Measured data* unless the file is marked as simulated.
- **Research Mode.** Opt-in study mode for instructors running an approved study. A participant enters a study code and consents; the lab then records answers, attempts, scores and timings on the device only, randomly assigns the mission feedback view (score summary or annotated replay), and offers a 15-item pre/post concept test and the System Usability Scale. The participant saves a study file to hand in, or withdraws, which deletes the record. Nothing is sent anywhere. See `docs/research/` for the protocol and consent templates.

## Classroom practical on simulated gait signals

**Aim.** Compare angular velocity across two simulated gait patterns while holding the subject inputs and noise setting fixed.

1. Open **Gait Fundamentals → The Gait Cycle** and work through to **Materials**.
2. Place the Foot IMU on the left ankle. Keep the subject inputs and signal quality at their defaults.
3. Select **Normal**, generate the signals, and download the synthetic CSV. Repeat with **Parkinsonian**, keeping the other inputs fixed.
4. In a spreadsheet or notebook, plot `gyro_y_deg_s` against `time_s` for both recordings. Compare the peak-to-peak angular velocity over the same first four seconds and describe any difference in waveform timing.
5. Submit the two plots, the comparison values with units, and a short explanation of what the simulation can teach about signal interpretation. Explain why a synthetic pattern alone cannot establish a patient diagnosis.

The CSV includes the sample index, time in seconds, inertial and force channels, and joint angles. `left_contact` and `right_contact` are the simulator’s contact references, encoded as 0 or 1. `cycle_fraction` is the position in the left-foot stride on a 0–1 scale. FSR channels are relative responses. The simulator accepts recordings up to ten minutes.

## Guides

- `docs/teacher-guide.md` — learning outcomes, suggested sequences, classroom codes and report marking.
- `CONTRIBUTING.md` — adding an experiment, required tests and the content citation rule.
- `MODEL.md` and `DATA_DICTIONARY.md` — the simulation model and every exported column.
- `docs/research/` — study protocol, consent templates, content-validity form and related-work notes.

## Validation

`npm run validate` compares the simulator with measured data and writes reports to `docs/validation/`:

- [Insole recordings of older adults](docs/validation/gaitpdb.md): vertical-force shape, stance and cadence.
- [OpenSim example walking trial](docs/validation/opensim-example.md): joint angles, force-plate force and, after running `conda run -n opensim python tools/opensim-pipeline/virtual_imu.py`, gyroscope signals from an OpenSim virtual IMU.

The OpenSim example files carry no licence, so they are downloaded at run time and not redistributed. The PhysioNet excerpts in `public/data/gaitpdb/` are redistributed under the Open Data Commons Attribution License with the attribution in that folder; regenerate them with `python3 tools/datasets/gaitpdb.py`.

## References for the teaching model

Sources for each model equation and parameter are listed in [MODEL.md](MODEL.md). Background reading:

- Perry and Burnfield, *Gait Analysis: Normal and Pathological Function*, for the Rancho Los Amigos phase framework.
- [Kram, Domingo and Ferris (1997)](https://doi.org/10.1242/jeb.200.4.821) and [Donelan and Kram (1997)](https://doi.org/10.1242/jeb.200.24.3193) on walking in reduced gravity and the Froude number.
- [Hebenstreit et al. (2015)](https://doi.org/10.1016/j.humov.2015.07.009) on how gait phase durations change with speed.
- [Measured lower-limb kinematics and kinetics](https://www.nature.com/articles/s41597-021-01057-9) and the [Camargo biomechanics dataset](https://www.epic.gatech.edu/opensource-biomechanics-camargo-et-al/) as reference examples of measured waveforms.
- [Interlink FSR integration guide](https://www.interlinkelectronics.com/downloads/integration-guides/fsr-400-series-integration-guide.pdf) for force-sensitive resistor characteristics and calibration.

See [CHANGELOG.md](CHANGELOG.md) for changes between versions.
