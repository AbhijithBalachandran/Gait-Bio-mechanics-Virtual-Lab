# KinetraxLearn Virtual Gait Lab

KinetraxLearn is a browser and Android teaching lab with 31 interactive experiments. It covers gait fundamentals, joint kinematics, ground reaction forces, inertial measurement units (IMUs), foot pressure sensors, gait event detection, pathological gait patterns, and simulated changes in gravity. Learner progress is stored on the device.

The lab uses synthetic teaching examples. Its curves and scenarios illustrate selected features of walking. Research-grade measurement, diagnostic performance, and rehabilitation outcomes require their own evidence. The revised lab keeps progress from the earlier prototype under its original storage key and records new assessments separately.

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

- **Signal Detective.** Practice on a simulated case, lock a detector setup, and score it on a different recording. Inspect missed and extra events using their replay buttons. The highest F1 for each mission is stored on this device.
- **Compare Trials.** Vary speed, sensor noise or external support one at a time. The trials share a time window, axes and playback cursor. The support comparison applies a simple force scaling with fixed motion.
- **Wearable Workbench.** Compare foot, shank and thigh IMUs and the combined heel and toe FSR signal. Change the detection rule, smoothing and minimum spacing. The same workbench is available in the course capstone.
- **Classroom Challenge.** Share a code or web link to reproduce the same synthetic case. Students can save an HTML report with plots, settings and scores. The Android APK uses the system file picker.
- **Timing Practice.** Try a visual response cue with keyboard, mouse or touch. The estimated time includes device latency and is discarded when you leave the activity.
- **Research Demo.** Inspect and export fictional trial records with answered, interrupted and timeout examples. This version sends no research data and has no student tracking. A real study needs institution-approved consent and storage plus an independently reviewed assessment bank.

## Classroom practical on simulated gait signals

**Aim.** Compare angular velocity across two simulated gait patterns while holding the subject inputs and noise setting fixed.

1. Open **Gait Fundamentals → The Gait Cycle** and work through to **Materials**.
2. Place the Foot IMU on the left ankle. Keep the subject inputs and signal quality at their defaults.
3. Select **Normal**, generate the signals, and download the synthetic CSV. Repeat with **Parkinsonian**, keeping the other inputs fixed.
4. In a spreadsheet or notebook, plot `gyro_y_deg_s` against `time_s` for both recordings. Compare the peak-to-peak angular velocity over the same first four seconds and describe any difference in waveform timing.
5. Submit the two plots, the comparison values with units, and a short explanation of what the simulation can teach about signal interpretation. Explain why a synthetic pattern alone cannot establish a patient diagnosis.

The CSV includes the sample index, time in seconds, inertial and force channels, and joint angles. `left_contact` and `right_contact` are the simulator’s contact references, encoded as 0 or 1. `cycle_fraction` is the position in the left-foot stride on a 0–1 scale. FSR channels are relative responses. The simulator accepts recordings up to ten minutes.

## References for the teaching model

- [Perry and Burnfield, *Gait Analysis*](https://api.pageplace.de/preview/DT0400.9781040143698_A49203435/preview-9781040143698_A49203435.pdf) describes the Rancho Los Amigos phase framework.
- [Measured lower-limb kinematics and kinetics](https://www.nature.com/articles/s41597-021-01057-9) and the [Camargo biomechanics dataset](https://www.epic.gatech.edu/opensource-biomechanics-camargo-et-al/) provide reference examples for interpreting waveform shape. The bundled curves are illustrative templates.
- [Jasiewicz et al.](https://www.sciencedirect.com/science/article/pii/S0966636206000129) illustrates reference-based gait-event evaluation. The lab uses fixed simulated timestamps and explicitly reports the matching tolerance.
- [Interlink FSR integration guide](https://www.interlinkelectronics.com/downloads/integration-guides/fsr-400-series-integration-guide.pdf) covers force-sensitive resistor characteristics and calibration.
- [Reduced-gravity gait transitions](https://journals.physiology.org/doi/full/10.1152/japplphysiol.00799.2010) and [measured treadmill unloading](https://pmc.ncbi.nlm.nih.gov/articles/PMC7007317/) address different experimental conditions.
