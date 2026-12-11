# KinetraxLearn: A Gamified Virtual Laboratory for Wearable-Sensor Gait Biomechanics—Development and Technical Validation

**Abhijith Balachandran**

⟨affiliation⟩ · ⟨e-mail⟩

*Manuscript draft. Describes KinetraxLearn version 2.3.0.*

---

***Abstract*—Wearable-sensor gait analysis requires learners to connect walking mechanics with sensor physics, signal processing, event detection, and validation against a reference. This paper presents KinetraxLearn, an open-source virtual laboratory that runs in a web browser or as an Android application, keeps all data on the device, and sends nothing to a server. It comprises eight modules with 31 experiments and 13 practice activities, including detector missions in which learners tune a detector on one recording, lock the settings, and are scored on a different transfer recording. A documented teaching model generates bilateral joint angles, ground reaction forces, insole responses, and inertial measurement unit (IMU) signals from one time base, with stride-averaged force balance, a Froude-number walking limit, and accelerometer output computed as specific force. The model was compared with measured data. For insole recordings of eight older adults, the stance-force shape correlation was 0.893 ± 0.050, simulated stance was 62.4 ± 0.3% versus 64.4 ± 3.3% measured, and simulated cadence was 105 ± 5 versus 103 ± 8 steps/min measured. For one adult's motion-capture and force-plate trial, joint-angle correlations were 0.976 (hip), 0.982 (knee), and 0.720 (ankle), and the vertical-force shape correlation was 0.976; simulated sagittal angular velocities correlated with an OpenSim virtual IMU at 0.789 (foot), 0.873 (shank), and 0.905 (thigh). The comparisons prompted two model changes, both disclosed here. The validation is partial; the model is a teaching model, not a measurement tool. A randomized trial comparing annotated replay with summary feedback is planned.**

***Index Terms*—Biomechanics, educational technology, gait analysis, gamification, inertial measurement units, simulation, virtual laboratory, wearable sensors.**

---

## I. INTRODUCTION

Gait analysis with wearable sensors joins three bodies of knowledge: the mechanics of walking, the physics of the sensors, and the signal processing that converts sensor output into gait events and parameters. A meta-analysis found good-to-excellent validity and reliability for spatiotemporal gait parameters measured with inertial measurement units (IMUs) in community-dwelling older adults [1]. In a systematic review of real-time gait detection with wearable sensors, rule-based threshold and peak methods applied to shank and foot IMUs were the most common approach, insole pressure sensors were the most common reference, and fewer than one-third of the methods had been validated on pathological gait [2].

To interpret a wearable gait recording, a learner needs every link in this chain. The learner must know how the gait cycle is divided, what each sensor measures, how placement, sampling rate, and clock synchronization change the signal, how a detector turns the signal into events, and how detected events are compared with a reference. The last link relies on agreement and reliability statistics, such as Bland–Altman limits of agreement [3] and intraclass correlation coefficients (ICCs) [4], [5]. Errors propagate along the chain. A detector that works on a clean signal need not work on a recording with sensor faults, and a high correlation between two methods does not show that they agree [3].

Existing teaching and research tools address parts of this chain. BodyWorks offers free, low-bandwidth interactive tools for physiology, motor control, and biomechanics teaching [6]. OpenSim provides research-grade musculoskeletal modeling and simulation with tutorials [7]. A scoping search, which was not systematic, found no openly available, browser-based teaching tool that takes learners through the whole wearable gait-analysis workflow: gait mechanics, sensor choice and placement, simulated acquisition with realistic imperfections, signal processing and event detection, validation against a reference, and analysis of measured recordings. A systematic search is required before this gap can be confirmed.

A second problem is evaluation. In health-professions education, gamification has increased use of learning material and, in some studies, improved learning outcomes, but most studies lacked a well-defined control group or theory [8], and the certainty of the evidence is low [9]. Comparisons of a digital tool with usual teaching confound the medium with content, time on task, and novelty, whereas comparisons of one design feature within the same medium are interpretable [10]. This paper therefore separates technical validation, which it reports, from educational evaluation, which it plans as a within-medium randomized controlled trial and does not report.

This paper presents KinetraxLearn, an open-source virtual gait laboratory, and makes five contributions:

- A browser and Android laboratory that works offline, keeps learner data on the device, and organizes the wearable gait-analysis workflow into eight modules with 31 experiments and 13 Studio activities.
- A documented teaching model that generates bilateral joint angles, ground reaction forces (GRFs), force-sensitive resistor (FSR) insole responses, and IMU signals from one time base. The model enforces stride-averaged vertical force balance, a Froude-number walking limit, a ground-constrained foot, and accelerometer output as specific force, and it computes ankle moment and power by planar inverse dynamics.
- A gamified assessment design in which learners tune detector settings on a practice recording, lock them, and receive points on a different transfer recording that contains realistic sensor faults; the points combine the F1 score with timing error.
- A partial technical validation against insole recordings of eight older adults from the PhysioNet *Gait in Parkinson's Disease* database [11], [12] and against one adult's motion-capture and force-plate trial, including an OpenSim virtual IMU [7]. The validation discloses two model changes that the comparisons prompted. A suite of 42 automated tests verifies the implementation.
- An opt-in, on-device research mode and a protocol for a randomized comparison of annotated replay feedback with score-summary feedback.

Section II reviews related work. Section III describes the system design and the simulation model. Section IV reports the technical validation and software verification. Section V summarizes the planned educational evaluation. Section VI discusses what the validation shows and does not show, and Section VII concludes.

## II. RELATED WORK

### A. Educational and Research Tools for Biomechanics

BodyWorks, developed by Martay et al., is a free collection of interactive online tools for physiology, motor-control, and biomechanics teaching; it is designed for low-bandwidth connections and is offered in three languages [6]. BodyWorks covers movement and muscle topics broadly rather than the wearable-sensor workflow, and its description did not report a learning-outcome evaluation [6]. Seth et al. described OpenSim, an open-source platform with which researchers model musculoskeletal dynamics and neuromuscular control and simulate human and animal movement [7]. OpenSim is a scientific benchmark; KinetraxLearn does not reproduce its musculoskeletal dynamics and uses it offline only as a validation reference (Section IV).

This paper does not compare learning effectiveness with BodyWorks, OpenSim, or other teaching resources.

### B. Wearable Gait Event Detection

Prasanth et al. systematically reviewed wearable sensor-based real-time gait detection [2]. Heel strike and toe-off were the events that the included studies targeted most often, and shank- and foot-mounted IMUs were the sensors they used most often; rule-based threshold and peak methods dominated, and insole pressure sensors were the reference most often used [2]. The event-detection activities in KinetraxLearn follow these choices. Learners compare foot, shank, and thigh IMUs with a heel and toe insole, build threshold and peak detectors, and evaluate them against a reference with precision, recall, F1 score, timing error, and bias.

### C. Gamification and Study Design

Van Gaalen et al. reviewed gamification in health-professions education and found that most studies lacked a well-defined control group and did not apply or report theory [8]. They also reported that pairing assessment with challenge attributes increased learners' use of the learning material [8]. A more recent meta-analysis of gamified learning for clinical reasoning in medical and allied health education found a positive pooled effect but rated the certainty of the evidence as low because of heterogeneity, risk of bias, and possible publication bias [9]. Cook argued that studies comparing computer-based learning with other media are confounded, whereas studies comparing variants of one design feature within the same medium can be interpreted [10]. The trial in Section V answers these points by comparing two versions of the same laboratory that differ only in mission feedback.

### D. Gait Science and Measurement Methods in the Laboratory

Perry and Burnfield's Rancho Los Amigos framework defines eight gait phases and a baseline stance of 62% of the stride [13]. Winter's anthropometric ratios define leg and segment lengths [14]. Stride-time variability is raised in Parkinson's disease [15], a finding built into the pathological-gait module. Adults change from walking to running near a Froude number of 0.5, and in simulated reduced gravity the transition occurs near the same Froude number [16], [17]. In Donelan and Kram's experiments in simulated reduced gravity, duty factor stayed nearly the same at equal Froude numbers, but relative stride length differed by up to 67% [18]. The reduced-gravity module draws on these three studies. The agreement and reliability activity teaches Bland–Altman analysis [3] and the ICC forms of Shrout and Fleiss [4], with the reporting guidance of Koo and Li [5].

## III. SYSTEM DESIGN

### A. Architecture and Platform

KinetraxLearn is a single-page application written in TypeScript with React 18 and built with Vite 6 (Fig. 1). Chart.js draws the signal plots, and React Router handles navigation. A Capacitor 7 wrapper packages the same web bundle as an Android application. GitHub Actions publishes the web build from the main branch to GitHub Pages. The current Android package is a debug build intended for local testing and classroom pilots; a store release requires separate release signing. Both forms work offline.

All computation runs on the learner's device, and the application sends nothing to a server. A set of TypeScript engine modules generates gait signals, detects and scores events, and computes the measurement statistics used in the activities. Learner progress, which includes experience points (XP), completed steps, stored predictions, and best mission points, is kept in the browser's local storage. Learners can export progress as a JSON file and restore it. On loading, each field is validated, and malformed fields fall back to their defaults. Simulated recordings are exported as comma-separated value (CSV) files whose columns are documented in a data dictionary. Mission and Studio reports are self-contained HTML pages with an embedded plot; their values are escaped, and they include no scripts. Each experiment summary exports an HTML lab report.

Every simulated case is seeded. Biological variability and sensor noise use separate random streams, so a change in sensor noise does not alter the stride sequence. A Classroom Challenge code, such as KL1-IMPACTS-0071, encodes a mission case and a seed, and it reproduces the same synthetic recordings on every device.

Every plot of simulated signals carries the label *Simulated data*. Plots of imported files carry the label *Measured data* unless the file is marked as simulated. Right-side traces are drawn dashed, so that left and right traces can be distinguished without color. The interface honors the operating system's reduced-motion preference and uses keyboard-operable controls, including a keyboard-navigable playback cursor on signal plots. Automated axe-core checks found no serious or critical violations (Section IV-F). Manual keyboard and screen-reader audits have not been done, and no claim of accessibility compliance is made.

> **Fig. 1.** [Placeholder: block diagram drawn by the author. Boxes: React user interface (modules, Studio, Dashboard); TypeScript engine (gait model, event detection, FSR and IMU models, missions, analysis); browser local storage (progress, research log); file outputs (CSV recordings, HTML reports, JSON progress, research CSV); bundled PhysioNet excerpts; Capacitor Android wrapper. An arrow labeled "no network transmission" marks the device boundary.] Architecture of KinetraxLearn. All computation and storage remain on the learner's device; the web and Android builds share one bundle.

### B. Learning Design

The laboratory contains eight modules with 31 experiments (Table I). The modules progress from gait fundamentals through joint kinematics and GRFs to IMUs, FSR insoles, event detection, pathological gait, and walking in altered gravity. The first three modules target undergraduate (UG) learners, the next two target undergraduate and postgraduate (PG) learners, and the last three target postgraduate learners. A module unlocks when the experiments of the previous module are complete. A Dashboard option opens every module for postgraduate students and instructors.

**TABLE I**
**Modules and Experiments**

| Module | Level · time | Experiments | Main learning outcome (teacher guide) |
|---|---|---|---|
| 1. Gait Fundamentals | UG · 45 min | The Gait Cycle; Stance vs Swing; Double Support Period; Spatiotemporal Parameters | Name gait phases and their timing; compute step length, stride length, cadence, and speed; explain the walk–run limit |
| 2. Joint Biomechanics | UG · 50 min | Hip Joint Kinematics; Knee Joint Kinematics; Ankle Joint Kinematics; Angle–Angle Diagrams | Describe sagittal hip, knee, and ankle motion; recognize how ankle conditions change angles, moment, and power |
| 3. Ground Reaction Forces | UG · 40 min | The GRF Curve; Bodyweight & Speed Effects; Pathological GRF Patterns | Explain the double-hump vertical force, its stride average, and the braking–propulsion pattern |
| 4. IMU Sensor World | UG+PG · 75 min | IMU Principles; Foot IMU Signals; Shank & Thigh IMU; Sensor Fusion; Signal Processing | Explain specific force and angular velocity; compare segments; describe drift, filter delay, and complementary-filter fusion |
| 5. FSR Foot Pressure Lab | UG+PG · 60 min | FSR Principles; Heel–Toe Pressure; FSR Event Detection; Combined Sensor Systems | Follow force to resistance, voltage, and ADC counts; explain saturation, hysteresis, and calibration |
| 6. Gait Event Detection | PG · 60 min | Threshold Detection; Peak Detection; Stride Segmentation; Algorithm Showdown | Build detectors and evaluate them with precision, recall, F1 score, timing error, and bias |
| 7. Pathological Gait | PG · 65 min | Parkinsonian Gait; Hemiplegic Gait; Antalgic Gait; Mystery Gait Patterns | Relate patterns to signatures in timing, symmetry, and variability; classify unseen cases |
| 8. Anti-Gravity Lab | PG · 55 min | Gravity Physics; Anti-Gravity Rehabilitation; Final Boss: Full System | Apply dynamic similarity; reason about body-weight support; combine sensors and detectors in a capstone |

*UG: undergraduate; PG: postgraduate; ADC: analog-to-digital converter. Times are the estimates shown in the application.*

Most experiments proceed through context, prediction, materials, protocol, results, reflection, and summary steps, and some add a free practice step (Fig. 2). In the prediction step, learners commit to numerical or multiple-choice predictions before they see a result, and the application stores each prediction. In the materials step, learners place virtual sensors on body segments and can download the simulated recording as a CSV file. The results step is an interactive task scored from 0 to 100. In The Gait Cycle experiment, for example, learners scrub through the first stride and place one marker inside each of the eight Rancho Los Amigos phases. A scored step can set a minimum score, and an attempt below that score must be repeated. The reflection step sets each stored prediction beside the simulated value and explains the difference. The summary step restates the key formula and concept and exports an HTML lab report with the experiment's steps, scores, and predictions. Steps unlock in order, and quiz options are shuffled for each attempt.

> **Fig. 2.** [Placeholder: screenshots from the application of The Gait Cycle experiment (Module 1): (a) the step indicator with completed, current, and locked steps; (b) the prediction step; (c) the results step with the phase-marking task; (d) the reflection step showing the stored prediction beside the simulated value.] Structure of an experiment. Predictions are recorded before results are shown and are revisited in the reflection step.

The Studio, labeled *Missions & Workbench* in the interface, groups 13 activities that practice specific measurement skills outside the module sequence (Table II). The teacher guide maps modules and Studio activities onto four course sequences, from a 4 h introductory biomechanics sequence to a capstone project of 2–4 weeks.

**TABLE II**
**Studio Activities**

| Activity | Learner task | Concepts practiced |
|---|---|---|
| Signal Detective | Tune an initial-contact detector on a practice recording, lock it, and score it on a transfer recording (three cases) | Detection rules, hysteresis, F1 score, timing error, bias |
| Tap the Contact | Tap at each left-foot initial contact of an animated walker at four levels; hits count within ±150 ms | Event timing, early or late bias |
| Compare Trials | Change walking speed, sensor noise, or external support one at a time with shared axes, time window, and cursor | Controlled comparison (support applies a simple force scaling with fixed motion) |
| Wearable Workbench | Compare foot, shank, and thigh IMUs and a combined heel and toe FSR; choose rule, hysteresis, smoothing, and spacing | Sensor choice and placement; also used in the course capstone |
| Sensor Mounting | Tilt and turn a foot IMU; estimate a hidden mounting tilt from the foot-flat reading and correct it | Axis mixing, gravity as a reference |
| FSR Bench | Follow force to resistance, voltage, and ADC counts | Saturation, loading and unloading hysteresis, calibration error during unloading |
| Two Clocks | Calculate the apparent step-time asymmetry caused by a late clock on one foot's sensor and the clock offset; realign the sensors | Sensor synchronization |
| Sampling Rate | Sample one contact at 25–500 Hz against a 1000 Hz reference | Timing resolution, lost impact peaks |
| Agreement & Reliability | Compare a detector with the reference across ten simulated participants and between two sessions | Bland–Altman bias and limits of agreement; ICC(2,1), SEM, MDC |
| Real Recordings | Explore 16 measured insole recordings or classify hidden-label cases | Stride-time and swing-time variability, stance symmetry, heel-unloading timing |
| Your Data | Import a CSV recording on the device, choose columns, detect events, and compute stride times | Analysis of the learner's own sensor data |
| Classroom Challenge | Share a code or link that reproduces a synthetic case; save an HTML report | Reproducible class exercises |
| Research Mode | Enroll with a study code and consent; export the study file | Research infrastructure (Section III-F) |

*SEM: standard error of measurement; MDC: minimal detectable change.*

### C. Simulation Model

The model is a teaching model. It generates kinematically consistent sagittal-plane signals for both limbs, enforces vertical force balance, and computes ankle moment by planar inverse dynamics. It does not simulate muscle dynamics. A model document in the repository (MODEL.md) lists every equation, parameter, default, and source and marks each value as empirical or illustrative. Table III summarizes the main parameters, and Fig. 3 shows the signals for one simulated stride.

***1) Time Base and Stride Variability:*** One bilateral time base drives every channel, and each recording starts at a left initial contact. The sample rate $f_\mathrm{s}$ defaults to 100 Hz (range 20–1000 Hz), and a recording is limited to 60 000 samples. The nominal stride time is

$$T = \frac{n}{f_\mathrm{s}}, \qquad n = \operatorname{round}\!\left(\frac{120\, f_\mathrm{s}}{c}\right) \tag{1}$$

where $c$ is the cadence in steps/min, so that every nominal stride is a whole number of samples. Stride $k$ lasts

$$n_k = \operatorname{round}\!\left[n\,(1 + \mathrm{CV}\, z_k)\right], \qquad |z_k| \le 2.5 \tag{2}$$

samples, where $z_k$ is a seeded standard normal variate clamped to ±2.5 and CV is the coefficient of variation. The default CV is 1.5% for typical gait. Healthy adults typically show a stride-time CV of about 1%–3%, and variability is raised in Parkinson's disease [15]. Within stride $k$, which starts at time $t_k$ and lasts $T_k = n_k/f_\mathrm{s}$, the left phase at time $t$ is $p = (t - t_k)/T_k$, and the right phase is $p - \varphi_\mathrm{R}$ wrapped to [0, 1], where $\varphi_\mathrm{R}$ is the right initial-contact offset. Because stride lengths are whole numbers of samples, every left contact falls exactly on a sample. A real sensor samples independently of foot contact, so the Sampling Rate activity derives its slower rates from a 1000 Hz recording at offset sample instants.

***2) Spatiotemporal Parameters:*** Leg length is $L = 0.53H$, where $H$ is body height, following Winter's greater-trochanter ratio [14]. The preferred step length is

$$\ell_0 = 0.413\,H\,\kappa, \qquad \kappa = \max\{0.6,\; 1 - 0.014\max(0,\ \mathrm{age} - 62)\} \tag{3}$$

The age factor $\kappa$ reflects the decline in walking speed of about 12%–16% per decade after about 62 years [19], which acts through step length rather than step frequency [20]. The step-length coefficient of 0.413 is a common rule of thumb whose source is still to be confirmed. Typical cadence is 117, 121, and 119 steps/min for male, female, and other sex inputs, respectively; women walk with a higher step frequency on average, and cadence does not change with age [20]. The exact cadence values are approximate. For a requested speed $v$,

$$c = c_0\sqrt{v / v_\mathrm{ref}}, \qquad \ell = \frac{60\,v}{c} \tag{4}$$

where $c_0$ is the typical cadence and $v_\mathrm{ref}$ is the preferred speed of a young adult of the same height. This heuristic raises both step length and cadence with speed and keeps the split of a given speed into step length and cadence independent of age. Stride length is the sum of the left and right steps, and speed equals mean step length times cadence divided by 60. Recordings contain whole strides, so the simulated distance can exceed the requested distance; both are reported.

***3) Stance, Double Support, and Bilateral Timing:*** The stance fraction is

$$S = \operatorname{clamp}\!\left(0.62 - 0.03\,(v_\mathrm{E} - 1.2),\ 0.56,\ 0.70\right) \tag{5}$$

where $v_\mathrm{E}$ is the Earth-equivalent speed in m/s defined in (8), and $\operatorname{clamp}(x, a, b) = \min(\max(x, a), b)$. The baseline of 62% follows Perry and Burnfield [13], and the slope of about 0.3 percentage points per 0.1 m/s across 0.6–1.7 m/s follows Hebenstreit et al. [21]. Right initial contact occurs at $\varphi_\mathrm{R} = 0.5$ of the left stride for symmetric walking and is shifted for hemiparetic and antalgic patterns. Walking always keeps one foot on the ground; both double-support intervals are kept at or above 3% of the stride:

$$\varphi_\mathrm{R} + S_\mathrm{R} - 1 \ge 0.03, \qquad S_\mathrm{L} - \varphi_\mathrm{R} \ge 0.03 \tag{6}$$

Total double support is the sum of the two left-hand sides of (6), which equals $2(S - 0.5)$ for symmetric walking. The Rancho Los Amigos phase boundaries of Perry and Burnfield, defined for a 62% stance cycle, are rescaled to the simulated stance and swing fractions [13].

***4) Froude-Limited Walking and Gravity:*** The Froude number is

$$\mathrm{Fr} = \frac{v^2}{gL} \le 0.5, \qquad v_\mathrm{max} = \sqrt{0.5\,gL} \tag{7}$$

and the model refuses speeds with Fr > 0.5, where adults change to running [16], [17]. For $L$ = 0.9 m, the walking limit is about 2.1 m/s on Earth, 1.3 m/s on Mars, and 0.85 m/s on the Moon. Under the dynamic-similarity assumption, gait is computed at the Earth-equivalent speed

$$v_\mathrm{E} = v\,\sqrt{9.81/g} \tag{8}$$

which has the same Froude number; cadence is then multiplied by $\sqrt{g/9.81}$, so every duration lengthens by $\sqrt{9.81/g}$ in lower gravity. Preferred walking therefore has the same Froude number, step length, and duty factor on every planet, with a slower cadence in low gravity. This assumption reproduces the duty-factor trend observed in simulated reduced gravity but not the stride-length behavior: at the same absolute speed, lower gravity gave lower duty factors and shorter relative strides [18]. Running is not modeled.

***5) Joint Kinematics and Ground-Constrained Foot:*** Hip, knee, and ankle angles are periodic, shape-preserving cubic curves (Fritsch–Carlson piecewise cubic Hermite interpolation [22]) through landmarks, so peaks and troughs occur only at landmarks (Table III). A template coordinate $x$ maps stance to 0–0.6 and swing to 0.6–1. The landmark values are consistent with published normal ranges [13], [14]. Heuristic speed effects scale the hip range by $1 + 0.12(v_\mathrm{E} - 1.2)$ and shift the knee loading peak by $8(v_\mathrm{E} - 1.2)$°, the knee swing peak by $4(v_\mathrm{E} - 1.2)$°, and push-off plantarflexion by $-4(v_\mathrm{E} - 1.2)$°, each within limits. Segment angles follow from the joint chain with the pelvis upright: thigh = hip, shank = hip − knee, and foot = hip − knee + ankle. In stance, the foot angle is constrained by the ground:

$$\theta_\mathrm{foot} = \operatorname{softplus}(\chi) - \operatorname{softplus}(\chi_\mathrm{hr} - \chi) \tag{9}$$

where $\chi$ is the chain angle, $\chi_\mathrm{hr}$ is the chain angle at heel rise ($x$ = 0.40), and softplus is a smooth ramp with a 3° smoothing width. The foot rolls over the heel until flat, stays flat, and then rolls over the forefoot. The correction, at most about 8°, fades out over the first half of swing. The resulting foot pitch is about +25° at initial contact, 0° in mid-stance, and about −60° to −67° near toe-off.

> **Fig. 3.** [Placeholder: plot generated from a CSV export of the materials step (normal pattern, default inputs, 1.2 m/s), one left stride from initial contact to the next initial contact. Panels: (a) hip, knee, and ankle angles; (b) left and right vertical and anterior–posterior GRF in body weights; (c) heel and toe insole responses; (d) foot IMU vertical specific force and sagittal angular velocity; contact references shaded.] Simulated bilateral signals for one stride. All channels share one time base; the summed vertical force averages one body weight over the stride.

***6) Ground Reaction Forces:*** The vertical force under each foot is a shape-preserving cubic curve over the stance fraction $u$. It rises from zero to a first peak $P_1$ at $\operatorname{clamp}(a_\mathrm{d} + 0.05, 0.12, 0.32)$, falls to a valley $V$ midway, and rises to a second peak $P_2$ at $1 - \operatorname{clamp}(b_\mathrm{d} + 0.05, 0.12, 0.32)$ before returning to zero. Here $a_\mathrm{d}$ and $b_\mathrm{d}$ are the initial and terminal double-support intervals as fractions of that foot's stance, so loading and unloading ramps of the two feet overlap correctly. The peaks and valley depend on speed (in body weights, BW):

$$\begin{aligned}
P_1 &= \operatorname{clamp}\!\left(1 + 0.25\,(v_\mathrm{E} - 0.6),\ 1,\ 1.35\right)\\
V &= \operatorname{clamp}\!\left(0.95 - 0.3\,(v_\mathrm{E} - 0.6),\ 0.55,\ 0.95\right)\\
P_2 &= \operatorname{clamp}\!\left(0.97 + 0.25\,(v_\mathrm{E} - 0.6),\ 0.97,\ 1.32\right)
\end{aligned} \tag{10}$$

In measured data, the first peak rises with speed and reaches around 1.2 BW near 1.5 m/s [23]. Each stride is scaled so that the summed vertical force averages body weight exactly:

$$\overline{F_\mathrm{L} + F_\mathrm{R} - mg} = 0, \qquad a_z = \frac{F_\mathrm{L} + F_\mathrm{R}}{m} - g \tag{11}$$

where $m$ is body mass, $g$ is gravitational acceleration, the overbar denotes the mean over a stride, and $a_z$ is the exported vertical center-of-mass acceleration. An optional heel-strike transient adds a 0.22 BW Gaussian at $u \approx 0.025$, separate from the weight-acceptance peak. The anterior–posterior force has a braking peak $-A$ at $u$ = 0.2 and a propulsive peak $+A$ at $u$ = 0.8, with

$$A = \operatorname{clamp}(0.15\,v_\mathrm{E},\ 0.06,\ 0.3)\ \mathrm{BW} \tag{12}$$

and the propulsive lobes of each stride are scaled so that the net anterior–posterior impulse is zero, as at steady speed. The mediolateral force (medial positive for each foot) has a brief lateral value of −0.03 BW near $u$ = 0.04 and medial peaks of about 0.06 BW. Gravity scales all forces through $mg$.

***7) Insole Model:*** The heel and toe loads are the vertical force multiplied by heel and toe weighting functions of $u$. The heel share falls from its contact value to zero by $u \approx 0.68$ (heel rise), and the toe share rises to one at toe-off. The exported response is load divided by body weight in relative units, with white noise of 0.03 times the noise setting, limited to 0–1.2 to represent saturation, and zero outside contact. The FSR Principles experiment uses an electrical chain:

$$R_\mathrm{FSR} = \max\!\left(200\ \Omega,\ \frac{500\ \mathrm{k\Omega}}{1 + 3F}\right), \qquad V_\mathrm{out} = 5\ \mathrm{V}\cdot\frac{3.3\ \mathrm{k\Omega}}{3.3\ \mathrm{k\Omega} + R_\mathrm{FSR}} \tag{13}$$

where $F$ is the applied force in newtons, so conductance rises roughly in proportion to force above a small actuation force [24]. A 10-bit analog-to-digital converter (ADC) digitizes $V_\mathrm{out}$. Helper functions model hysteresis, with the unloading branch higher by $4hF_\mathrm{peak}f(1-f)$, where $h$ is the hysteresis fraction and $f = F/F_\mathrm{peak}$ (a maximum of $hF_\mathrm{peak}$ at half load), and creep, as a factor $1 + c_\mathrm{cr}\ln(1 + t_\mathrm{load})$, where $c_\mathrm{cr}$ is the creep coefficient and $t_\mathrm{load}$ is the time under load in seconds.

***8) IMU Forward Model:*** In stance, the foot is anchored to the ground through its pivots: heel, then flat foot, then forefoot. In swing, the ankle follows a cubic Hermite path from toe-off to the next contact, with velocities matched at both ends. The shank and thigh hang from a hip that advances one stride length per stride with a vertical excursion of $\operatorname{clamp}(0.012 + 0.012\,v_\mathrm{E},\ 0.015,\ 0.04)$ m, highest at mid-stance. Segment lengths are 0.245$H$ (thigh), 0.246$H$ (shank), and 0.152$H$ (foot), with an ankle height of 0.039$H$ [14]. The accelerometer output is specific force in the sensor frame:

$$\boldsymbol{f} = \boldsymbol{R}^{\mathsf{T}}(\boldsymbol{a} - \boldsymbol{g}) \tag{14}$$

where $\boldsymbol{a}$ is the second difference of the sensor position (step 2 ms) and $\boldsymbol{R}$ rotates the sensor frame by the segment angle plus any misalignment. At rest, the vertical axis reads +1 g, and in free fall it reads zero. The gyroscope output is the time derivative of the segment angle (central difference, step 2 ms). An initial-contact transient on the impacted limb adds a Gaussian of 6 ms (foot), 10 ms (shank), or 18 ms (thigh) width with an amplitude of 70, 25, or 3 m/s², scaled by speed and heel load. These values are illustrative and are ordered foot > shank > thigh because the impact shock from ground contact is attenuated as it travels up the body [25]. The off-axis channels (mediolateral acceleration, roll, and yaw rate) are illustrative sinusoids, not mechanically derived signals. At 1.2 m/s, typical outputs are a foot mid-swing angular velocity of 450–520 °/s, a foot accelerometer contact peak of about 70–80 m/s², and thigh accelerations within about ±6 m/s².

***9) Sensor Imperfections:*** The sensor input adds misalignment about the mediolateral axis, mounting yaw (which mixes the forward and mediolateral axes), accelerometer and gyroscope bias, a gyroscope bias random walk, range saturation (default ±16 g and ±2000 °/s), ADC resolution, and white noise. These values are illustrative and are not taken from a specific device.

***10) Ankle Inverse Dynamics:*** For the left foot in stance, the vertical and anterior–posterior GRFs act at the center of pressure (COP), which moves along the sole from the heel contact point to the metatarsal heads in proportion to the forefoot share of the load. With weak plantarflexors, the COP progresses only 60% as far. The internal ankle moment (plantarflexor positive) and ankle power are

$$M = \frac{(x_\mathrm{COP} - x_\mathrm{a})\,F_\mathrm{v} - (y_\mathrm{COP} - y_\mathrm{a})\,F_\mathrm{AP}}{m}, \qquad P = M\,\omega_\mathrm{pf} \tag{15}$$

where $(x_\mathrm{a}, y_\mathrm{a})$ is the ankle position, $y_\mathrm{COP}$ = 0 at the ground, and $\omega_\mathrm{pf}$ is the plantarflexion angular velocity. Positive power denotes energy generation. The mass and inertia of the foot are neglected. At 1.2 m/s, the model gives a peak plantarflexor moment of about 1.6 N·m/kg near 46% of the cycle, a push-off power burst of about 4.5 W/kg near 52%, and negative power (absorption) in mid-stance. Ankle moment and power have not been validated.

***11) Pathology Patterns and Ankle Conditions:*** Parkinsonian, hemiparetic, and antalgic patterns are parameterized scalings of the typical templates, presented in the interface as simulated gait with the characteristics of each condition rather than as clinical models (Table IV). A severity factor $s$ takes the values 0.5 (mild), 1 (moderate), and 1.5 (severe), and the affected side of hemiparetic and antalgic patterns is selectable. The hemiparetic pattern lengthens the paretic step [26]. Joint changes include a flexed posture and reduced hip range in the Parkinsonian pattern; a stiff knee, plantarflexed contact, and foot drop in the hemiparetic pattern; and reduced knee loading flexion in the antalgic pattern. All three patterns reduce push-off. For a moderate severity and a height of 170 cm, the Parkinsonian pattern gives a cadence of about 125 steps/min and a step of about 0.49 m; the hemiparetic pattern, a cadence of about 90 steps/min; and the antalgic pattern, a stance-time symmetry index of about 24%.

The ankle experiment compares five isolated conditions applied to both limbs: typical, restricted dorsiflexion, plantarflexor weakness, foot drop, and steppage. Restricted dorsiflexion caps the terminal-stance dorsiflexion peak at 2°. Plantarflexor weakness raises that peak to 16°, limits push-off plantarflexion to −5°, and halves braking and propulsion, which must remain equal at steady speed. Foot drop holds the ankle at −12° in swing and −10° at contact, with little heel load at contact. Steppage, added in version 2.2.0, combines foot drop with the usual compensation [13]: knee swing flexion increases by 15° and hip range by a factor of 1.25, so that the toes clear the ground with a high-stepping swing. The hip-range factor also enlarges hip extension, which is a simplification.

**TABLE III**
**Main Model Parameters**

| Quantity | Value or rule | Basis |
|---|---|---|
| Sample rate; recording length | 100 Hz default (20–1000 Hz); ≤ 60 000 samples | Design choice |
| Stride-time CV, typical | 1.5% | Within the 1%–3% range of healthy adults [15] |
| Leg length | 0.53$H$ | [14] |
| Preferred step length | 0.413$H$ × age factor, (3) | Rule of thumb; source to be confirmed |
| Age factor | 1 − 0.014·max(0, age − 62), minimum 0.6 | [19], [20] |
| Typical cadence | 117 (male), 121 (female), 119 (other) steps/min | [20]; approximate |
| Stance fraction | 0.62 − 0.03($v_\mathrm{E}$ − 1.2), limited to 0.56–0.70, (5) | [13], [21] |
| Minimum double-support interval | 3% of the stride, each interval | Walking constraint |
| Walking limit | Fr ≤ 0.5, (7) | [16], [17] |
| Hip landmarks ($x$: angle, °) | 0: 30 · 0.10: 27 · 0.49: −14 · 0.62: −7 · 0.88: 32 | Teaching values [13], [14] |
| Knee landmarks ($x$: angle, °) | 0: 5 · 0.14: 18 · 0.42: 5 · 0.60: 37 · 0.74: 61 · 0.95: 8 | Teaching values [13], [14] |
| Ankle landmarks ($x$: angle, °) | 0: 0 · 0.09: −7 · 0.47: 10 · 0.60: −18 · 0.78: 2 | Teaching values [13], [14] |
| Vertical GRF peaks and valley | (10), in BW | Heuristic; trend as in [23] |
| Anterior–posterior GRF peak | clamp(0.15$v_\mathrm{E}$, 0.06, 0.3) BW; zero net impulse | Heuristic |
| Mediolateral GRF | −0.03 BW lateral near $u$ = 0.04; medial peaks ≈ 0.06 BW | Illustrative |
| Heel-strike transient (optional) | +0.22 BW Gaussian at $u$ ≈ 0.025 | Illustrative |
| Segment lengths | Thigh 0.245$H$, shank 0.246$H$, foot 0.152$H$, ankle height 0.039$H$ | [14] |
| Hip vertical excursion | clamp(0.012 + 0.012$v_\mathrm{E}$, 0.015, 0.04) m | Heuristic |
| Contact transient (foot, shank, thigh) | 6, 10, 18 ms width; 70, 25, 3 m/s² amplitude | Illustrative |
| IMU range | ±16 g; ±2000 °/s (default) | Illustrative |
| IMU white noise | 0.25/0.12/0.4 m/s² (accelerometer); 1.5/5/1.5 °/s (gyroscope); × noise level | Illustrative |
| Insole response | Noise 0.03 × noise level; saturation at 1.2 | Illustrative |
| FSR electrical chain | (13); 10-bit ADC | [24] |
| Severity factor $s$ | 0.5 (mild), 1 (moderate), 1.5 (severe) | Teaching scale |
| Event-matching tolerance | ±60 ms | Design choice |

*$H$: body height; $v_\mathrm{E}$: Earth-equivalent speed; $x$: template coordinate (stance 0–0.6, swing 0.6–1).*

**TABLE IV**
**Pathology Pattern Parameters**

| Parameter | Parkinsonian (both sides) | Hemiparetic (affected side) | Antalgic (painful side) |
|---|---|---|---|
| Step-length factor | 1 − 0.30$s$ | 1 − 0.20$s$ | 1 − 0.15$s$ |
| Cadence factor | 1 + 0.05$s$ | 1 − 0.25$s$ | 1 − 0.05$s$ |
| Stance change | +0.03$s$, both sides | Affected −0.06$s$; other +0.04$s$ | Painful −0.10$s$; sound +0.03$s$ |
| Right-contact offset (right affected) | 0.5 | 0.5 + 0.04$s$ | 0.5 + 0.04$s$ |
| Affected-side step length | — | ×(1 + 0.10$s$), longer paretic step [26] | ×(1 + 0.12$s$), short sound-limb step |
| Stride-time CV default | 1.5 + 1.5$s$ % | 2 + 1.5$s$ % | 2% |

*$s$: severity factor. Joint and loading changes are listed in MODEL.md, Section 6.*

### D. Gamification and Assessment

***1) Detector Missions:*** The Signal Detective activity offers three mission cases: *Extra impacts*, *Weak contacts*, and *Mixed interference*. Each case opens with a one-line case file that frames the problem and offers one optional hint. Opening the hint is logged in research mode but does not change the points, so the primary outcome of the planned study remains comparable between arms. Each mission has three stages: Tune, Test, and Review (Fig. 4). In Tune, the learner adjusts a detector on a practice recording. The settings are the detection rule (rising threshold crossing or peak), the threshold, the hysteresis, the width of a trailing moving average, the minimum spacing between events, and, in the Wearable Workbench, the sensor placement. In Test, the settings are locked and applied to a transfer recording that differs from the practice recording in random seed and walking speed; in the *Extra impacts* case, for example, the practice recording is at 1.15 m/s and the transfer recording is at 1.5 m/s. Each trial covers 34 m of walking, which yields at least 20 left-foot contacts at every mission speed. The final experiment of Module 8 uses the Wearable Workbench mission as the course capstone.

Detections are matched one-to-one in time order to reference contacts within ±60 ms. The mission reports true positives (TP), false positives (FP), false negatives (FN), precision, recall, the F1 score $F_1 = 2\mathrm{TP}/(2\mathrm{TP} + \mathrm{FP} + \mathrm{FN})$, the mean absolute timing error (MAE) of matched events, the signed timing bias (positive = late), and the filter delay. The mission points are

$$\mathrm{points} = 100 \cdot F_1 \cdot \left[1 - 0.4\,\min\!\left(1, \frac{\mathrm{MAE}}{60\ \mathrm{ms}}\right)\right] \tag{16}$$

rounded to an integer. The trailing moving average is causal, as in a real-time device, and delays events by $(w-1)/2$ samples for a window of $w$ samples, so the score exposes the cost of heavy smoothing. Hysteresis requires the signal to fall a set distance below the threshold before a new event can start, which suppresses repeated detections on a chattering signal. A mission is passed at 75 points. The Studio shows a gold medal at 95 points or more, silver at 80, and bronze at 60, and it stores the best points for each mission on the device.

After a mission, learners receive one of two feedback views. The summary view reports the points and metrics. The annotated replay view also marks matched, missed, and extra detections on the waveform and provides a replay button for each error. Outside research mode, learners can switch between the views; in research mode, the view is fixed to the allocated study arm (Section III-F).

> **Fig. 4.** [Placeholder: screenshots of a Signal Detective mission (*Mixed interference*): (a) Tune stage on the practice recording; (b) Review stage on the transfer recording with the annotated replay view, showing matched, missed, and extra detection markers; (c) the same result in the summary view.] Detector mission workflow. Settings are tuned on one recording, locked, and scored on a different recording at another walking speed.

***2) Realistic Sensor Faults:*** Mission recordings contain faults that a default detector cannot ignore. For IMU placements, the faults are extra impact pulses between true contacts, weakened contact peaks, and, in the mixed case, baseline drift; their sizes are scaled to each sensor's own contact peak, so every placement faces a comparable challenge. For the insole, the faults are an offset of 0.03 and noise in swing, cable-flex spikes of 0.3–0.42, insole slip that slows heel loading on two of three contacts, connector dropouts of three samples, and creep drift of +0.18 across the recording. These faults resulted from a design correction. In version 1.2.0, the default detector settings with the heel and toe FSR passed every mission, including the capstone. Version 1.3.0 added the insole faults to close this exploit, and a regression test now checks that the default FSR setting scores below 75 points on the capstone transfer recording (Section IV-F).

***3) Hidden-Label Cases:*** The Mystery Gait Patterns experiment generates four fictional cases from the engine with the pattern label hidden. Learners calculate the stride-time CV and the stance-time symmetry index (SI)

$$\mathrm{SI} = \frac{|t_\mathrm{L} - t_\mathrm{R}|}{0.5\,(t_\mathrm{L} + t_\mathrm{R})} \times 100 \tag{17}$$

where $t_\mathrm{L}$ and $t_\mathrm{R}$ are the left and right stance times [27], and learners match each case using these measurements and a case history. The Real Recordings activity offers a hidden-label challenge on measured recordings (Section III-E). Other activities also require reasoning rather than recall. The gravity experiments ask for Froude numbers and walk–run predictions instead of repeating the displayed gravity, and the scenarios of the Algorithm Showdown experiment have different winning detectors.

***4) Experience Points, Levels, and Badges:*** Completed steps earn XP. A scored step earns XP in proportion to its score, and a reading step earns 20% of its XP. XP accumulates across ten levels, from *Gait Novice* at 0 XP to *Biomechanics Master* at 5300 XP. Experiments that carry a badge award it on completion. The level is recomputed from XP whenever progress is restored, so an edited progress file cannot set a level directly. XP, levels, and badges therefore reward completion and accuracy within the application; they do not reward time on task. The teacher guide states that these scores are not a validated assessment and should not be used alone for grades.

### E. Measured Data

The laboratory includes 16 excerpts from the PhysioNet *Gait in Parkinson's Disease* database (DOI 10.13026/C24H3N) [11]: eight from older adults without Parkinson's disease and eight from people with Parkinson's disease. The excerpts are redistributed under the Open Data Commons Attribution License (ODC-By) 1.0 with an attribution file. A reproducible pipeline downloads the source files, verifies their checksums, and converts them. Each excerpt stores, at 100 Hz and in newtons, the total insole force under each foot and the signals of one heel sensor and one toe sensor per foot. An index lists each recording's group, sex, age, height, mass, walking speed, and Hoehn and Yahr stage. Left stride and swing summaries exclude stride durations more than 25% from the participant median. The technical validation in Section IV-B used eight control recordings of the Ga study in this database [28].

The Real Recordings activity computes stride-time and swing-time variability, heel-unloading timing, and stance symmetry (Fig. 5). Since version 2.2.0, stance symmetry has been reported with three measures: the SI in (17), the symmetry ratio (SR), and the log asymmetry (LA) [29],

$$\mathrm{SR} = \frac{\max(t_\mathrm{L}, t_\mathrm{R})}{\min(t_\mathrm{L}, t_\mathrm{R})}, \qquad \mathrm{LA} = 100\,\left|\ln\frac{t_\mathrm{L}}{t_\mathrm{R}}\right| \tag{18}$$

all of which indicate symmetry at their minimum values (SI = 0, SR = 1, LA = 0). In the hidden-label mode, learners classify recordings without seeing the group. The Your Data activity reads a delimited text file (comma, semicolon, or tab) of up to 200 000 rows and 20 MB in the browser only, estimates the sample rate from the median time interval, and detects events and stride times on a column that the learner chooses.

> **Fig. 5.** [Placeholder: screenshot of Studio → Real Recordings for one control recording and one Parkinson's disease recording: heel and toe insole forces with detected contacts and the computed stride-time CV, swing-time CV, SI, SR, and LA. Plots carry the label *Measured data*.] Analysis of measured insole recordings from the PhysioNet *Gait in Parkinson's Disease* database (ODC-By 1.0).

### F. Research Mode

Research mode, added in version 2.1.0, is off by default and records nothing until a participant enrolls. To enroll, the participant enters a study code of 3–20 capital letters, digits, or hyphens and gives consent on the device; the consent version of the information sheet is stored with the enrollment. The application then allocates the participant with equal probability to the summary or the annotated replay feedback arm, using the platform's cryptographic random number generator. The allocated arm fixes the mission feedback view.

While a participant is enrolled, the application logs enrollment, every step attempt (including failed attempts), question answers, missions, Studio activities, assessments, and questionnaires, with scores, attempt numbers, and durations. The log is stored only on the participant's device, up to 20 000 events. The participant exports it as a CSV study file with 13 columns, documented in the data dictionary, and hands it to the researcher. Withdrawal deletes the enrollment and the log from the device. Research mode includes a 15-item concept test, used as pre-test and post-test, and the System Usability Scale (SUS) [30]. A fictional example study file shows the format without collecting data. A real study requires institution-approved consent and storage and an independently reviewed assessment bank.

## IV. TECHNICAL VALIDATION

### A. Approach

The technical validation (Study A) compared the model with two sources of measured data: insole recordings of eight older adults and one adult's motion-capture and force-plate trial, from which an OpenSim virtual IMU was also computed. The command `npm run validate` regenerated both comparisons and wrote the reports, which were not edited by hand; the virtual IMU required a separate OpenSim script, described in Section IV-D. The reports describe engine version 2.0.0. Releases 2.1.0 to 2.3.0 added research, reporting, analysis, and mission features and the steppage condition, and the validation values are unchanged. Agreement was summarized by the correlation coefficient $r$ and the root-mean-square error (RMSE) between time-normalized curves, together with directly compared stance percentages, cadences, peak values, and ranges.

### B. Comparison With Measured Insole Recordings

***1) Methods:*** The data were 20 s excerpts of usual walking by eight older adults without Parkinson's disease (control group, Ga study) from the PhysioNet *Gait in Parkinson's Disease* database [11], [12], [28]. Cadence and the stride-time denominator for stance percentage used retained left stride intervals. Stance means and force shape used all complete stances of the relevant foot. Each participant's height, mass, age, sex, and measured walking speed were entered into the simulator. Left-foot stances were time-normalized to 0%–100% of stance and averaged. Because insole totals are not calibrated to body weight, the measured and simulated curves were each scaled to a mean stance force of one before their shapes were compared. Stance percentage and cadence were compared directly.

***2) Results:*** Table V summarizes the results as mean ± standard deviation (SD) across participants, Table VI lists them for each participant, and Fig. 6 shows the curves. The shape correlation was 0.893 ± 0.050, ranging from 0.776 (GaCo07) to 0.931 (GaCo05). Stance was 62.4 ± 0.3% of the stride in simulation and 64.4 ± 3.3% in the recordings; cadence was 105 ± 5 and 103 ± 8 steps/min, respectively. The largest cadence difference occurred for GaCo04 (95 measured versus 110 simulated steps/min). In scaled units, the simulated first peak exceeded the measured first peak in seven of eight participants, and the simulated valley was lower than the measured valley in all eight.

**TABLE V**
**Comparison With Insole Recordings of Eight Older Adults (Mean ± SD Across Participants)**

| Measure | Value |
|---|---|
| Shape correlation $r$ (measured vs. simulated stance force) | 0.893 ± 0.050 |
| Shape RMSE (scaled force units) | 0.182 ± 0.031 |
| Stance, % of stride: measured | 64.4 ± 3.3 |
| Stance, % of stride: simulated | 62.4 ± 0.3 |
| Cadence, steps/min: measured | 103 ± 8 |
| Cadence, steps/min: simulated | 105 ± 5 |
| Measured valley ÷ first peak | 0.87 ± 0.09 |

**TABLE VI**
**Insole Comparison for Each Participant (Measured / Simulated Where Two Values Are Shown; Peaks in Scaled Units)**

| ID | Age | Speed (m/s) | $r$ | RMSE | First peak | Valley | Stance % | Cadence |
|---|---|---|---|---|---|---|---|---|
| GaCo01 | 66 | 1.07 | 0.901 | 0.182 | 1.29 / 1.42 | 1.11 / 1.03 | 64.3 / 62.4 | 97 / 101 |
| GaCo02 | 74 | 1.04 | 0.889 | 0.185 | 1.37 / 1.42 | 1.11 / 1.05 | 68.2 / 62.5 | 108 / 101 |
| GaCo03 | 69 | 1.05 | 0.929 | 0.159 | 1.24 / 1.41 | 1.09 / 1.03 | 68.5 / 62.4 | 95 / 100 |
| GaCo04 | 86 | 1.18 | 0.883 | 0.189 | 1.12 / 1.43 | 0.99 / 0.97 | 63.1 / 62.1 | 95 / 110 |
| GaCo05 | 75 | 0.92 | 0.931 | 0.149 | 1.14 / 1.39 | 1.13 / 1.10 | 67.6 / 62.8 | 112 / 103 |
| GaCo06 | 82 | 1.12 | 0.917 | 0.174 | 1.15 / 1.43 | 1.02 / 1.01 | 60.6 / 62.2 | 102 / 106 |
| GaCo07 | 79 | 1.28 | 0.776 | 0.251 | 1.50 / 1.44 | 1.04 / 0.92 | 61.6 / 61.8 | 114 / 114 |
| GaCo08 | 78 | 0.97 | 0.917 | 0.165 | 1.15 / 1.41 | 1.09 / 1.08 | 61.1 / 62.7 | 99 / 104 |

> **Fig. 6.** [Placeholder: plot generated from the data computed by `npm run validate` (tools/validation/gaitpdb.ts): mean left-foot stance force, scaled to a mean of one, against percentage of stance, measured (solid) and simulated (dashed), one panel per participant GaCo01–GaCo08.] Measured and simulated vertical-force shapes for eight older adults. Insole totals are not calibrated, so only shape is compared.

### C. Comparison With a Motion-Capture and Force-Plate Trial

***1) Methods:*** The data were the OpenSim gait2354 example trial (subject01_walk1) from the opensim-models repository: one adult of 72.6 kg walking on a treadmill, with joint angles from marker-based inverse kinematics and vertical GRF from a force plate [7]. The files carry no license statement, so they were downloaded at run time for the comparison and not redistributed; only summary statistics are reported. Right-foot initial contact (0.618 s), toe-off, and the next contact were found from the force plate with a threshold of 20 N. The joint angles covered the first 79% of that stride. The simulator was run for a 175 cm, 72.6 kg adult at the speed whose cadence matched the trial (0.97 m/s). Height was assumed because the files do not contain it. Joint-angle curves were compared at the same stride fractions and force curves at the same stance fractions. OpenSim reports knee flexion as negative, so its sign was reversed.

***2) Results:*** Table VII lists the results, and Fig. 7 shows the curves. Measured stance was 64.1% of the stride and simulated stance 62.7%, and cadence was 97 steps/min in both. The hip and knee correlations were 0.976 and 0.982, and the ankle correlation was 0.720 with an RMSE of 9.0°. The simulated knee range (55.1°) was smaller than the measured range (68.7°), and the simulated ankle range (26.9°) was larger than the measured range (22.8°). The simulated vertical force peaks and valley lay within 0.03 BW of the measured values, and the force shape correlation was 0.976 with an RMSE of 0.068 BW.

### D. Comparison With an OpenSim Virtual IMU

***1) Methods:*** A virtual IMU was computed in OpenSim from the measured kinematics of the same trial as finite differences of segment orientation in the scaled subject model (tools/opensim-pipeline/virtual_imu.py). The sagittal angular velocities of virtual sensors on the right foot, shank, and thigh were compared with the simulator's gyroscope output over 0%–79% of the stride.

***2) Results:*** The correlations were 0.789 (foot), 0.873 (shank), and 0.905 (thigh), with RMSE values of 92, 42, and 43 °/s (Table VII, Fig. 8). The simulated foot angular velocity ranged from −385 to 274 °/s, compared with −422 to 231 °/s for the virtual IMU.

**TABLE VII**
**Comparison With the OpenSim Example Trial (One Adult, One Stride)**

| Measure | $r$ | RMSE | Measured | Simulated |
|---|---|---|---|---|
| Stance (% of stride) | — | — | 64.1 | 62.7 |
| Cadence (steps/min) | — | — | 97 | 97 |
| Hip flexion, range (°) | 0.976 | 6.9° | 43.2 | 42.8 |
| Knee flexion, range (°) | 0.982 | 6.5° | 68.7 | 55.1 |
| Ankle dorsiflexion, range (°) | 0.720 | 9.0° | 22.8 | 26.9 |
| Vertical GRF, first peak (BW) | — | — | 1.08 | 1.10 |
| Vertical GRF, mid-stance valley (BW) | — | — | 0.83 | 0.85 |
| Vertical GRF, second peak (BW) | — | — | 1.08 | 1.07 |
| Vertical GRF, stance shape | 0.976 | 0.068 BW | — | — |
| Foot angular velocity, range (°/s) | 0.789 | 92 °/s | −422 to 231 | −385 to 274 |
| Shank angular velocity, range (°/s) | 0.873 | 42 °/s | −210 to 206 | −151 to 222 |
| Thigh angular velocity, range (°/s) | 0.905 | 43 °/s | −108 to 186 | −111 to 175 |

*Joint angles and angular velocities cover 0%–79% of the stride; force covers stance. Measured angular velocities come from the OpenSim virtual IMU, not a physical sensor.*

> **Fig. 7.** [Placeholder: plot generated from the data computed by `npm run validate` (tools/validation/opensimExample.ts): (a)–(c) hip, knee, and ankle angles over 0%–79% of the stride, measured (solid) and simulated (dashed); (d) vertical GRF in body weights over stance.] Joint angles and vertical GRF for the OpenSim gait2354 example trial and the simulator at a matched cadence.

> **Fig. 8.** [Placeholder: plot of sagittal angular velocity of the right foot, shank, and thigh over 0%–79% of the stride from the OpenSim virtual IMU (tools/opensim-pipeline/virtual_imu.py, solid) and the simulator (dashed).] Gyroscope comparison with an OpenSim virtual IMU computed from the measured kinematics.

### E. Model Changes Prompted by Validation

The comparisons prompted two changes in version 2.0.0, which the validation reports disclose. First, version 1.4.0 overestimated cadence at a given speed by about 15 steps/min for the older adults because its age adjustment also raised cadence. Version 2.0.0 made cadence independent of age at a given speed, consistent with Oberg et al. [20], so that age shortens only the preferred step. Second, version 1.4.0 simulated stance about 4 percentage points shorter than the insole data and about 3.5 percentage points shorter than the motion-capture trial. Version 2.0.0 raised the baseline stance from 60% to Perry and Burnfield's 62% of the stride [13]. Because the same data prompted both changes, the cadence and stance comparisons in Tables V–VII are not fully independent tests of the model.

### F. Software Verification

The repository contains 42 automated tests, which run with the Node.js test runner on bundles built by Vite (Table VIII); the accessibility checks also run in continuous integration. The engine file contains 39 tests of the model, event detection, missions, measurement analysis, data handling, and research mode. Two render tests render every step of all 31 experiments, the home page, the Dashboard, and all 13 Studio activities. One accessibility test injects axe-core into the server-rendered markup of the home page, the Dashboard, every experiment, and every Studio activity and fails if any serious or critical violation is found. The color-contrast and region rules are disabled in this test because contrast checking requires rendered layout. These tests verify that the implementation matches its specification; they do not validate the model against measurement.

**TABLE VIII**
**Automated Test Suite (42 Tests)**

| Group | Representative checks |
|---|---|
| Consistency | Speed equals step length × cadence/60 to within 10⁻⁹; stride length equals the sum of steps; all channels share one time base; invalid inputs are refused |
| Kinetics | Summed vertical force averages body weight within ±1% for four patterns, three speeds, and two gravity values; anterior–posterior impulse cancels within 1% of the braking impulse; vertical force is zero in swing and its valley deepens with speed |
| Timing | At least one foot is always on the ground; the walking limit follows Fr = 0.5 at three gravity values; stance shortens by 0.2–0.4 percentage points per 0.1 m/s; all eight Rancho phases and two double-support intervals occur in one stride |
| Kinematics and sensors | Joint angles stay in physiological ranges; the integrated foot gyroscope matches the foot angle within 3°; a still accelerometer reads about 1 g; contact peaks are ordered foot > shank > thigh; misalignment, mounting yaw, bias, and saturation act as specified |
| Pathology and ankle | Pathology follows the selected side and severity; ankle moment shows a push-off burst before toe-off that weak plantarflexors reduce; steppage lifts the knee more than foot drop |
| Event detection and missions | One-to-one matching penalizes missed and extra detections; hysteresis gives one event per contact on a chattering signal; every mission trial has at least 20 contacts; the default detector scores F1 < 0.9 on transfer; a locked setting with F1 ≥ 0.95 on both recordings exists for every case; the default FSR setting scores below 75 points on the capstone for three seeds, whereas a tuned IMU setting can reach 75 |
| Measurement analysis | ICC reproduces the worked example of Shrout and Fleiss [4]; Bland–Altman bias and limits; SEM and MDC; cross-correlation recovers a clock offset; SI, SR, and LA agree for symmetric steps and do not depend on side order |
| Data and files | CSV export round-trips both contact references; CSV import handles delimiters, headers, and missing cells; saved progress survives corruption and old formats; HTML reports escape values; the 16 measured recordings give plausible cadence and variability |
| Research mode | Nothing is logged before consented enrollment; the study file is exported as CSV; withdrawal deletes the record; allocation is balanced over 2000 simulated draws; SUS is scored by the standard rule |
| Rendering (2 tests) | Every experiment step, page, and Studio activity renders |
| Accessibility (1 test) | No serious or critical axe-core violations on any page, experiment, or Studio activity |

## V. PLANNED EDUCATIONAL EVALUATION

The educational evaluation (Study B) has not been conducted. Its protocol is a draft submitted for ethics review and has not yet been approved; institutional details remain placeholders.

### A. Design and Participants

The study will be a two-arm, parallel-group, individually randomized controlled trial within one course. Participants will be allocated 1:1 on their own devices at enrollment to summary or annotated replay feedback after each event-detection mission, and everything else will be identical. This within-medium design follows the recommendation to compare one design feature rather than a digital tool with usual teaching [10] and supplies the controlled comparison that the gamification literature calls for [8], [9]. Undergraduate students aged 18 years or over who are enrolled in the course and consent will be eligible; previous users of KinetraxLearn research mode will be excluded. Participation will be voluntary and will not affect grades.

### B. Procedure

In session 1, participants will read the information sheet, consent, enroll with a study code, and complete the 15-item pre-test (about 25 min). Over one week, they will work through Modules 1, 4, and 6 and the Signal Detective missions at their own pace (about 2–3 h), receiving feedback according to their arm. In session 2, they will complete the capstone mission on its transfer recording (about 20 min). The post-test (the same 15 items, shuffled), the SUS, and a cognitive-load questionnaire will follow (about 25 min). An optional session 4 weeks later will include a delayed post-test and a transfer task on measured recordings with hidden labels (about 25 min). Participants will export their study file at the end of each session and upload it to secure institutional storage.

### C. Outcomes

Table IX lists the planned outcomes. The primary research question is whether annotated replay feedback improves transfer performance on an unseen recording more than score-summary feedback. The primary hypothesis is that transfer points on the capstone mission will be higher in the replay arm.

**TABLE IX**
**Planned Outcomes of the Feedback Trial**

| Outcome | Measure | Source in the application |
|---|---|---|
| Primary: transfer | Points on the capstone transfer recording (F1 × timing factor, 0–100) | Mission events, item *transfer* |
| Conceptual understanding | Post-test percentage correct, adjusted for pre-test | Assessment events |
| Retention and real-data transfer | Delayed post-test; hidden-label accuracy on measured recordings | Assessment and activity events |
| Usability | SUS [30] | Questionnaire events |
| Cognitive load | Ten-item cognitive-load instrument [31] | Collected separately |
| Process | Attempts, time on step, practice checks before locking | Step-attempt and mission events |

### D. Sample Size and Analysis

Detecting a standardized difference of $d$ = 0.5 in the primary outcome with 80% power at a two-sided $\alpha$ of 0.05 requires 64 participants per arm (128 in total); allowing for 15% attrition, 76 participants per arm (152 in total) will be recruited. If the available cohort is smaller, the study will run as a pilot of 15–30 participants to estimate variance, attrition, and feasibility and will be reported as a pilot. The primary analysis will be an analysis of covariance (ANCOVA) of transfer points by arm with the pre-test score as covariate, reporting the adjusted mean difference with its 95% confidence interval. Post-test scores will be analyzed by ANCOVA with the pre-test as covariate, and SUS and cognitive-load scores by Mann–Whitney tests or ordinal models if they are not normally distributed. Analyses will follow the intention-to-treat principle by allocated arm, with a sensitivity analysis of complete cases. Because the concept-test items have not been validated, their internal consistency and item difficulty will be reported.

### E. Threats to Validity

An expert panel will check the content validity of the new concept test before the study. Learners in the same class may share settings; because the capstone transfer recording is the same for everyone, its seed will be changed for the study cohort. Device timing varies, so timing results will be reported as relative rather than absolute values.

## VI. DISCUSSION

### A. What the Technical Validation Shows

The comparisons indicate that the templates produce signals in a realistic range for the conditions tested. For eight older adults, the simulated vertical-force shape correlated with the insole curves at 0.893 ± 0.050, and simulated stance and cadence lay within the spread of the measured values. For one adult, hip and knee angles correlated at 0.976 and 0.982, the vertical force peaks lay within 0.03 BW of the force-plate values, and the shank and thigh angular velocities correlated with the virtual IMU at 0.873 and 0.905. The validation also changed the model: it exposed an age effect on cadence and a stance deficit that the verification tests had not detected, because those tests check the model against its own specification.

The same comparisons locate the model's weakest signals. The ankle angle ($r$ = 0.720) and the foot angular velocity ($r$ = 0.789) agreed less well than the proximal signals, and the simulated knee range (55.1°) was smaller than the measured range (68.7°). In the insole data, the simulated first peak exceeded the measured one in seven of eight participants and the simulated valley was lower in all eight, so the simulated curves showed a more pronounced double hump than these insole curves. This difference may reflect the older participants' gait, the partial sole coverage of the insole sensors, or the model; the present data cannot separate these explanations. The between-participant SD of simulated stance (0.3 percentage points) was much smaller than the measured SD (3.3 percentage points), because the model varies stance only through speed and subject inputs.

### B. What the Validation Does Not Show

The validation is partial. It covers vertical-force shape, stance, and cadence in eight older adults with uncalibrated insoles; and joint angles, force-plate force, and virtual gyroscope signals in one adult on a treadmill, for a single stride and with an assumed height. Neither comparison tests whether the templates represent a population. The older adults (mean age 76.1 years) differ from the young adults that the default templates represent, the 20 s excerpts give few strides, and the insole comparison assesses shape but not magnitude. The cadence and stance comparisons are not fully independent, because the same data prompted the corresponding model changes. The IMU comparison used a virtual IMU computed from kinematics; no physical IMU recording has been compared. Ankle moment and power, the pathology patterns, the isolated ankle conditions (including steppage), reduced-gravity walking, and the sensor-fault models have not been validated. A multi-participant validation against an open dataset with motion capture and inertial sensors is still needed for an independent test.

### C. Known Model Limitations

The model document lists the following limitations:

1. Landmark values are typical teaching values, not population means.
2. Running is not modeled, and speeds above Fr = 0.5 are refused.
3. Reduced-gravity walking assumes dynamic similarity, which matches duty factor but not stride length [18].
4. Pelvis motion, arm swing, and frontal- or transverse-plane kinematics are not modeled, and the off-axis IMU channels are illustrative.
5. Pathology patterns are parameterized scalings of the typical templates and do not capture freezing, festination, circumduction, or trunk lean.
6. Impact transients, IMU noise, and sensor-imperfection values are illustrative and are not taken from a specific device.
7. The foot's pre-swing angular velocity (about −500 to −700 °/s at 1.5–1.8 m/s) is probably higher than in measured data. The OpenSim trial at 0.97 m/s does not test this speed range.
8. The step-length rule (0.413 × height) needs a confirmed source.

For these reasons, the laboratory is suitable for teaching but not for research measurement, diagnosis, or rehabilitation decisions. Its outputs are labeled as simulated, and the classroom practical in the documentation asks learners to explain why a synthetic pattern alone cannot establish a patient diagnosis.

### D. Relation to Existing Tools

KinetraxLearn concentrates on the wearable-sensor gait workflow and so has a narrower scope than BodyWorks, which covers physiology, motor control, and biomechanics broadly and is available in three languages [6]. It is also not a substitute for OpenSim [7]. OpenSim simulates musculoskeletal dynamics, whereas KinetraxLearn enforces vertical force balance, kinematic consistency, and planar ankle inverse dynamics but does not simulate muscles. In this work, the two tools were complementary: OpenSim served as the validation reference. No comparison of learning effectiveness with these or other tools has been made, and none is claimed. KinetraxLearn does not replace a physical gait laboratory, in which learners handle real sensors and their faults.

### E. Gamification Design

The gamified elements were designed so that points depend on transferable skill rather than on reproducing displayed values. Locking settings before a transfer recording at a different speed penalizes overfitting to the practice recording. Scoring F1 together with timing error penalizes detectors that find every contact late, and exposing the delay of a causal filter connects the score to a real design trade-off. The FSR exploit in version 1.2.0 shows that such properties must be tested. A regression test now checks that the default setting fails the capstone while a tuned setting can pass. Whether these elements improve learning is unknown. The reviews in Section II reported positive but low-certainty evidence for gamification [8], [9], and the trial in Section V is designed to test one feature, the feedback view, in isolation.

### F. Future Work

Future work will validate the model against a multi-participant open dataset with motion capture and physical inertial sensors, confirm or replace the step-length rule, run a systematic literature search to test the gap stated in Section I, complete manual keyboard and screen-reader audits, and, after ethics approval, conduct the feedback trial or a pilot.

## VII. CONCLUSION

KinetraxLearn is a browser and Android virtual laboratory for wearable-sensor gait biomechanics with eight modules, 31 experiments, and 13 Studio activities. Its documented teaching model generates bilateral kinematic, kinetic, insole, and inertial signals from one time base. Against insole data from eight older adults, the vertical-force shape correlated at 0.893 ± 0.050, and simulated stance and cadence were 62.4 ± 0.3% and 105 ± 5 steps/min, compared with 64.4 ± 3.3% and 103 ± 8 steps/min measured. Against one adult's trial, hip and knee angles correlated at 0.976 and 0.982, the ankle at 0.720, and simulated gyroscope signals correlated with an OpenSim virtual IMU at 0.789 to 0.905. The validation prompted two disclosed model changes, and 42 automated tests verified the implementation.

These results support the use of KinetraxLearn as a teaching model whose signals fall in a realistic range for the conditions tested, with documented weaknesses at the ankle and foot. They do not support its use for measurement, diagnosis, or rehabilitation decisions, and they say nothing about learning outcomes. A randomized trial will test whether annotated replay feedback improves transfer compared with score-summary feedback, and a multi-participant dataset with motion capture and inertial sensors will provide an independent test of the model.

## DATA AND CODE AVAILABILITY

The source code, model documentation (MODEL.md), data dictionary, validation reports, teacher guide, and study documents are available at https://github.com/AbhijithBalachandran/Gait-Bio-mechanics-Virtual-Lab under the MIT License. The laboratory runs at https://abhijithbalachandran.github.io/Gait-Bio-mechanics-Virtual-Lab/. The PhysioNet *Gait in Parkinson's Disease* excerpts (DOI 10.13026/C24H3N) are redistributed in the repository under the Open Data Commons Attribution License v1.0, with attribution, and can be regenerated by `python3 tools/datasets/gaitpdb.py`. The OpenSim gait2354 example files are not redistributed because they carry no license statement; `npm run validate` downloads them at run time from the opensim-models repository, and the virtual IMU is computed by `tools/opensim-pipeline/virtual_imu.py`. An archived release DOI will be added ⟨Zenodo DOI⟩.

## REFERENCES

[1] L. Yin, X. Xu, R. Wang, F. Li, Y. Wang, and L. Wang, "Validity and reliability of inertial measurement units on gait, static balance and functional mobility performance among community-dwelling older adults: A systematic review and meta-analysis," *EFORT Open Rev.*, vol. 10, no. 4, pp. 172–185, 2025, doi: 10.1530/EOR-2024-0088.

[2] H. Prasanth et al., "Wearable sensor-based real-time gait detection: A systematic review," *Sensors*, vol. 21, no. 8, Art. no. 2727, 2021, doi: 10.3390/s21082727.

[3] J. M. Bland and D. G. Altman, "Statistical methods for assessing agreement between two methods of clinical measurement," *Lancet*, vol. 1, no. 8476, pp. 307–310, 1986, doi: 10.1016/S0140-6736(86)90837-8.

[4] P. E. Shrout and J. L. Fleiss, "Intraclass correlations: Uses in assessing rater reliability," *Psychol. Bull.*, vol. 86, no. 2, pp. 420–428, 1979, doi: 10.1037/0033-2909.86.2.420.

[5] T. K. Koo and M. Y. Li, "A guideline of selecting and reporting intraclass correlation coefficients for reliability research," *J. Chiropr. Med.*, vol. 15, no. 2, pp. 155–163, 2016, doi: 10.1016/j.jcm.2016.02.012.

[6] J. L. B. Martay, H. Martay, and F. P. Carpes, "BodyWorks: Interactive interdisciplinary online teaching tools for biomechanics and physiology teaching," *Adv. Physiol. Educ.*, vol. 45, no. 4, pp. 715–719, 2021, doi: 10.1152/advan.00069.2021.

[7] A. Seth et al., "OpenSim: Simulating musculoskeletal dynamics and neuromuscular control to study human and animal movement," *PLoS Comput. Biol.*, vol. 14, no. 7, Art. no. e1006223, 2018, doi: 10.1371/journal.pcbi.1006223.

[8] A. E. J. van Gaalen et al., "Gamification of health professions education: A systematic review," *Adv. Health Sci. Educ. Theory Pract.*, vol. 26, no. 2, pp. 683–711, 2021, doi: 10.1007/s10459-020-10000-3.

[9] C.-Y. Lee, C.-H. Lee, H.-Y. Lai, P.-J. Chen, M.-M. Chen, and S.-Y. Yau, "Do games work? A meta-analytic synthesis of gamified learning for clinical reasoning in medical and allied health education," *Med. Educ. Online*, vol. 31, no. 1, Art. no. 2614233, 2026, doi: 10.1080/10872981.2026.2614233.

[10] D. A. Cook, "The research we still are not doing: An agenda for the study of computer-based learning," *Acad. Med.*, vol. 80, no. 6, pp. 541–548, 2005, doi: 10.1097/00001888-200506000-00005.

[11] T. Pollard et al., "PhysioNet as a global platform for biomedical research," *Nature Health*, 2026, doi: 10.1038/s44360-026-00096-z.

[12] J. Hausdorff, "Gait in Parkinson's disease" (version 1.0.0), PhysioNet, Feb. 2008, doi: 10.13026/C24H3N.

[13] J. Perry and J. M. Burnfield, *Gait Analysis: Normal and Pathological Function*, 2nd ed. Thorofare, NJ, USA: SLACK, 2010.

[14] D. A. Winter, *Biomechanics and Motor Control of Human Movement*, 4th ed. Hoboken, NJ, USA: Wiley, 2009.

[15] J. M. Hausdorff, "Gait dynamics in Parkinson's disease: Common and distinct behavior among stride length, gait variability, and fractal-like scaling," *Chaos*, vol. 19, no. 2, Art. no. 026113, 2009, doi: 10.1063/1.3147408.

[16] R. Kram, A. Domingo, and D. P. Ferris, "Effect of reduced gravity on the preferred walk-run transition speed," *J. Exp. Biol.*, vol. 200, no. 4, pp. 821–826, 1997, doi: 10.1242/jeb.200.4.821.

[17] R. M. Alexander, "Optimization and gaits in the locomotion of vertebrates," *Physiol. Rev.*, vol. 69, no. 4, pp. 1199–1227, 1989, doi: 10.1152/physrev.1989.69.4.1199.

[18] J. M. Donelan and R. Kram, "The effect of reduced gravity on the kinematics of human walking: A test of the dynamic similarity hypothesis for locomotion," *J. Exp. Biol.*, vol. 200, no. 24, pp. 3193–3201, 1997, doi: 10.1242/jeb.200.24.3193.

[19] J. E. Himann, D. A. Cunningham, P. A. Rechnitzer, and D. H. Paterson, "Age-related changes in speed of walking," *Med. Sci. Sports Exerc.*, vol. 20, no. 2, pp. 161–166, 1988, doi: 10.1249/00005768-198820020-00010.

[20] T. Oberg, A. Karsznia, and K. Oberg, "Basic gait parameters: Reference data for normal subjects, 10–79 years of age," *J. Rehabil. Res. Dev.*, vol. 30, no. 2, pp. 210–223, 1993.

[21] F. Hebenstreit, A. Leibold, S. Krinner, G. Welsch, M. Lochmann, and B. M. Eskofier, "Effect of walking speed on gait sub phase durations," *Hum. Mov. Sci.*, vol. 43, pp. 118–124, 2015, doi: 10.1016/j.humov.2015.07.009.

[22] F. N. Fritsch and R. E. Carlson, "Monotone piecewise cubic interpolation," *SIAM J. Numer. Anal.*, vol. 17, no. 2, pp. 238–246, 1980, doi: 10.1137/0717021.

[23] T. S. Keller, A. M. Weisberger, J. L. Ray, S. S. Hasan, R. G. Shiavi, and D. M. Spengler, "Relationship between vertical ground reaction force and speed during walking, slow jogging, and running," *Clin. Biomech.*, vol. 11, no. 5, pp. 253–259, 1996, doi: 10.1016/0268-0033(95)00068-2.

[24] Interlink Electronics, "FSR 400 series integration guide." Accessed: ⟨date⟩. [Online]. Available: https://www.interlinkelectronics.com/downloads/integration-guides/fsr-400-series-integration-guide.pdf

[25] C. D. Napoli, J. Hamill, W. Hoogkamer, and R. van Emmerik, "Dynamic visual acuity during asymmetric walking," *Hum. Mov. Sci.*, vol. 85, Art. no. 102998, 2022, doi: 10.1016/j.humov.2022.102998.

[26] C. K. Balasubramanian, M. G. Bowden, R. R. Neptune, and S. A. Kautz, "Relationship between step length asymmetry and walking performance in subjects with chronic hemiparesis," *Arch. Phys. Med. Rehabil.*, vol. 88, no. 1, pp. 43–49, 2007, doi: 10.1016/j.apmr.2006.10.004.

[27] R. O. Robinson, W. Herzog, and B. M. Nigg, "Use of force platform variables to quantify the effects of chiropractic manipulation on gait symmetry," *J. Manipulative Physiol. Ther.*, vol. 10, no. 4, pp. 172–176, 1987.

[28] G. Yogev, N. Giladi, C. Peretz, S. Springer, E. S. Simon, and J. M. Hausdorff, "Dual tasking, gait rhythmicity, and Parkinson's disease: Which aspects of gait are attention demanding?" *Eur. J. Neurosci.*, vol. 22, no. 5, pp. 1248–1256, 2005, doi: 10.1111/j.1460-9568.2005.04298.x.

[29] K. K. Patterson, W. H. Gage, D. Brooks, S. E. Black, and W. E. McIlroy, "Evaluation of gait symmetry after stroke: A comparison of current methods and recommendations for standardization," *Gait Posture*, vol. 31, no. 2, pp. 241–246, 2010, doi: 10.1016/j.gaitpost.2009.10.014.

[30] J. Brooke, "SUS: A 'quick and dirty' usability scale," in *Usability Evaluation in Industry*, P. W. Jordan et al., Eds. London, U.K.: Taylor & Francis, 1996, pp. 189–194.

[31] J. Leppink, F. Paas, C. P. M. Van der Vleuten, T. Van Gog, and J. J. G. Van Merriënboer, "Development of an instrument for measuring different types of cognitive load," *Behav. Res. Methods*, vol. 45, no. 4, pp. 1058–1072, 2013, doi: 10.3758/s13428-013-0334-1.

---

## Author Notes (remove before submission)

1. Check publisher cities for [13], [14], and [30]; add an access date for [24]; and add volume and page numbers for [11] when they are assigned.
2. Add the Zenodo DOI of the archived release and, after the study, the ethics approval reference.
3. Citation recency: 7 of 31 references are from 2021 or later. The other 24 define a method, dataset, instrument, software, or model parameter used in this work and are kept as documented exemptions: [3]–[5], [7], [10], [12]–[24], [26]–[31].
4. [11] (Pollard et al., 2026) is the citation that PhysioNet currently asks users to include; [12] cites the dataset as listed on its PhysioNet page.
5. Uncited comparison tools (Stanford, UVic, Virtual Labs India) were removed from Section II; add them back only with citable sources.
6. Run iThenticate or the journal's similarity check before submission; the overlap figures in the QA summary are estimates.
