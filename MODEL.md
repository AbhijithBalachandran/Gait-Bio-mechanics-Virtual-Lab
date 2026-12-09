# KinetraxLearn Gait Model

This document describes how KinetraxLearn simulates walking: every equation, parameter, default and source, and what is empirical versus illustrative. It applies to version 2.3.0 (`src/engine/syntheticGait.ts` and related files).

**Status.** The model is a teaching model. It is verified numerically by the regression tests in `tests/virtual-lab.test.ts`; it has been **partly validated** against measured gait data (insole recordings from 8 older adults and one adult motion-capture, force-plate and OpenSim virtual-IMU trial; §12). A multi-participant validation is still needed. Plots and exports are labelled *Simulated data*.

---

## 1. Time base

- One bilateral time base drives every channel. The recording starts at a left initial contact.
- Sample rate `fs` defaults to 100 Hz (range 20–1000 Hz). Recordings are limited to 60,000 samples.
- The nominal stride time `T = n / fs`, where `n = round(120·fs / cadence)` samples, so every nominal stride is a whole number of samples.
- **Stride-to-stride variability.** Each stride length in samples is `n_k = round(n·(1 + CV·z_k))`, with `z_k` a seeded standard normal clamped to ±2.5. Biological variability uses its own random stream, separate from sensor noise. Default CV by pattern: typical 1.5%; Parkinsonian 1.5 + 1.5·s %; hemiparetic 2 + 1.5·s %; antalgic 2% (s is the severity factor, §6). Healthy adults typically show stride-time CV of about 1–3%, and variability is raised in Parkinson's disease [Hausdorff 2009].
- Within stride *k* the left phase is `p = (t − t_k)/T_k` (0–1). The right phase is `p − φ_R` wrapped to 0–1, where `φ_R` is the right initial-contact offset (§3).
- Because stride lengths are whole numbers of samples, every left contact falls exactly on a sample. A real sensor samples independently of when the foot lands, so the sampling-rate activity takes its slower rates from a 1000 Hz recording at offset sample instants.
- Events (`leftIC`, `leftTO`, `rightIC`, `rightTO`) are the sample indices where each foot's contact starts or ends. The right foot is already in stance at sample 0, which is not an event.

## 2. Spatiotemporal parameters

| Quantity | Equation or value | Source / status |
|---|---|---|
| Leg length | `L = 0.53 × height` (greater-trochanter height) | Winter anthropometric ratio [Winter 2009] |
| Typical step length | `0.413 × height × ageScale` | Common rule of thumb; same for both sexes because height explains most of the difference. **Source to be confirmed.** |
| Age effect | `ageScale = 1 − 0.014·max(0, age − 62)`, minimum 0.6 | Speed falls ~12–16% per decade after ~62 years [Himann 1988], through step length rather than step frequency [Oberg 1993] |
| Typical cadence | 117 (male), 121 (female), 119 (other) steps/min | Women walk with a higher step frequency on average [Oberg 1993]; exact values are approximate. Cadence does not change with age [Oberg 1993]. |
| Requested speed | cadence = typical cadence × √(v / v_ref), with v_ref the preferred speed of a young adult of the same height; step = v·60/cadence | Heuristic: step length and cadence both rise with speed; age does not change how a given speed is split (fixed in 2.0.0) |
| Stride length | left step + right step | Definition |
| Speed | `v = mean step × cadence / 60` | Definition (tested to 1e-9) |
| Distance | whole strides: `totalDistance = strides × stride length ≥ requestedDistance` | Both values are reported |

## 3. Stance, double support and left/right timing

- Walking stance fraction: `S = 0.62 − 0.03·(v_E − 1.2)`, limited to 0.56–0.70, where `v_E` is the Earth-equivalent speed (§4). Baseline 62% of the stride [Perry and Burnfield 2010]; stance shortens by about 0.3 percentage points per 0.1 m/s across 0.6–1.7 m/s [Hebenstreit 2015]. (Raised from 60% in version 2.0.0 after both validations in §12 showed stance about 3.5 points too short.)
- The affected and unaffected sides get the stance offsets in §6.
- Right initial contact occurs at `φ_R` of the left stride (0.5 for symmetric walking; shifted for hemiparetic and antalgic patterns, §6).
- **Walking always keeps one foot on the ground.** Both double-support intervals are kept at or above 3% of the stride:
  `φ_R + S_R − 1 ≥ 0.03` (initial double support of the left stance) and `S_L − φ_R ≥ 0.03`.
- Total double support = `(φ_R + S_R − 1) + (S_L − φ_R)`; for symmetric walking `2·(S − 0.5)`.
- Rancho Los Amigos phase labels use Perry and Burnfield's boundaries (initial contact 0–2%, loading response 2–12%, mid-stance 12–31%, terminal stance 31–50%, pre-swing 50–62%, initial swing 62–75%, mid-swing 75–87%, terminal swing 87–100% of a 62% stance cycle), rescaled to the simulated stance and swing fractions [Perry and Burnfield 2010].

## 4. Gravity and the walk–run limit

- Froude number: `Fr = v² / (g·L)`. The model refuses speeds with `Fr > 0.5`, where adults change to running; the transition occurs near the same Froude number in simulated reduced gravity [Kram 1997; Alexander 1989]. Walking speed limit: `v_max = √(0.5·g·L)` (about 2.1 m/s on Earth, 1.3 m/s on Mars and 0.85 m/s on the Moon for L = 0.9 m).
- **Dynamic similarity.** Gait is computed at the Earth-equivalent speed `v_E = v·√(9.81/g)`, which has the same Froude number, and time is rescaled by `√(g/9.81)`. Preferred walking therefore has the same Froude number, step length and duty factor on every planet, with a slower cadence in low gravity.
- **Limitation.** In simulated reduced gravity people kept nearly the same duty factor at equal Froude numbers, but relative stride length differed by up to 67%; at the same absolute speed, lower gravity gave lower duty factors and *shorter* relative strides [Donelan and Kram 1997]. The model reproduces the duty-factor trend but not the stride-length behaviour.
- Running is not modelled.

## 5. Joint and segment kinematics

- Joint angles are periodic shape-preserving cubic curves (Fritsch–Carlson PCHIP) through landmarks; peaks and troughs occur only at landmarks. Template coordinate x maps stance to 0–0.6 and swing to 0.6–1.
- Typical landmarks (degrees; flexion and dorsiflexion positive), consistent with published normal ranges [Perry and Burnfield 2010; Winter 2009]:

| Joint | Landmarks (x: angle) |
|---|---|
| Hip | 0: 30 · 0.10: 27 · 0.49: −14 · 0.62: −7 · 0.88: 32 |
| Knee | 0: 5 · 0.14: 18 · 0.42: 5 · 0.60: 37 · 0.74: 61 · 0.95: 8 |
| Ankle | 0: 0 · 0.09: −7 · 0.47: 10 · 0.60: −18 · 0.78: 2 |

- **Speed effects** (heuristic): hip range ×(1 + 0.12·(v_E − 1.2)), knee loading peak +8·(v_E − 1.2)°, knee swing peak +4·(v_E − 1.2)°, push-off plantarflexion −4·(v_E − 1.2)°, each limited.
- **Segment angles** from the joint chain with the pelvis upright: thigh = hip, shank = hip − knee, foot = hip − knee + ankle.
- **Ground constraint for the foot.** In stance the foot angle is `softplus(chain) − softplus(heelRise − chain)`, with a 3° smoothing width, where `heelRise` is the chain angle at x = 0.40. The foot rolls over the heel until flat, stays flat, then rolls over the forefoot. The correction (at most about 8°) fades out over the first half of swing. Resulting foot pitch: about +25° at initial contact, 0° in mid-stance and about −60 to −67° near toe-off.

## 6. Pathology patterns

Severity factor `s`: mild 0.5, moderate 1, severe 1.5. The affected side (hemiparetic and antalgic) is selectable; default right. These are parameterised teaching patterns, described as "simulated gait with … characteristics", not clinical models.

| Parameter | Parkinsonian (both sides) | Hemiparetic (affected side) | Antalgic (painful side) |
|---|---|---|---|
| Step-length factor | 1 − 0.30·s | 1 − 0.20·s | 1 − 0.15·s |
| Cadence factor | 1 + 0.05·s | 1 − 0.25·s | 1 − 0.05·s |
| Stance change | +0.03·s both | affected −0.06·s, other +0.04·s | painful −0.10·s, sound +0.03·s |
| Right-contact offset (right affected) | 0.5 | 0.5 + 0.04·s | 0.5 + 0.04·s |
| Affected-side step length | — | ×(1 + 0.10·s), longer paretic step [Balasubramanian 2007] | ×(1 + 0.12·s), short sound-limb step |
| Joint changes | flexed posture (hip, knee +5·s°), hip range ×(1 − 0.25·s), knee swing −8·s°, reduced push-off, flatter contact (ankle at contact −6·s°) | hip range ×(1 − 0.2·s), stiff knee (swing −17·s°), plantarflexed contact −6·s°, foot drop (swing ankle 2 − 10·s°), reduced push-off | hip range ×(1 − 0.1·s), knee loading −4·s°, reduced push-off |
| Loading | flatter vertical force, smaller braking and propulsion, heel load at contact 1 − 0.5·s | lower second peak and propulsion, limb load ×(1 − 0.1·s), heel load at contact 1 − 0.55·s | lower first peak, limb load ×(1 − 0.2·s) |
| Stride CV default | 1.5 + 1.5·s % | 2 + 1.5·s % | 2% |

**Isolated ankle conditions** (`ankleCondition`, both limbs, used in the ankle experiment): restricted dorsiflexion caps the terminal-stance dorsiflexion peak at 2°; plantarflexor weakness raises it to 16°, limits push-off plantarflexion to −5° and halves braking and propulsion (they must stay equal at steady speed); foot drop holds the ankle at −12° in swing and −10° at contact, with little heel load at contact. Steppage adds the usual compensation for foot drop: knee swing flexion +15° and hip range ×1.25, so the toes clear the ground with a high-stepping swing (the hip-range factor also enlarges extension, a simplification).

Typical outcomes (moderate, 170 cm): Parkinsonian cadence ≈ 125 steps/min and step ≈ 0.49 m; hemiparetic cadence ≈ 90 steps/min; antalgic stance-time symmetry index ≈ 24% (≈ 11% mild, ≈ 34% severe).

## 7. Ground reaction forces

- **Vertical force per foot** over stance fraction u (PCHIP): 0 at u = 0; half the first peak at a/2; first peak P1 at `clamp(a + 0.05, 0.12, 0.32)`; valley V midway; second peak P2 at `1 − clamp(b + 0.05, 0.12, 0.32)`; half of P2 at `1 − b/2`; 0 at u = 1. Here a and b are the initial and terminal double-support intervals as fractions of that foot's stance, so loading and unloading ramps overlap correctly.
- Speed dependence: `P1 = clamp(1 + 0.25·(v_E − 0.6), 1, 1.35)`, `V = clamp(0.95 − 0.3·(v_E − 0.6), 0.55, 0.95)`, `P2 = clamp(0.97 + 0.25·(v_E − 0.6), 0.97, 1.32)` (body weights). The first peak rises with speed in measured data, around 1.2 BW near 1.5 m/s [Keller 1996].
- **Whole-body balance.** Each stride is scaled so that the mean of left plus right vertical force equals body weight exactly: `F_L + F_R − m·g = m·a_z` averages to zero over a stride. The exported channel `comAccZ = (F_L + F_R)/m − g`. Tested to ±1%.
- Optional heel-strike impact transient (`heelImpact`): +0.22 BW Gaussian at u ≈ 0.025, separate from the weight-acceptance peak.
- **Anterior–posterior force:** braking peak −A at u = 0.2, propulsive peak +A at u = 0.8, `A = clamp(0.15·v_E, 0.06, 0.3)` BW. Within each stride the propulsive lobes are scaled so that net AP impulse is zero (steady speed). Tested to ±1% of the braking impulse.
- **Mediolateral force** (medial positive for each foot): brief lateral −0.03 BW near u = 0.04, then medial with peaks of about 0.06 BW.
- Gravity scales all forces through `m·g`.

## 8. Insole (FSR) model

- Heel and toe loads: `F_heel = F_vertical × w_heel(u)`, `F_toe = F_vertical × w_toe(u)`. The heel share falls from its contact value to zero by u ≈ 0.68 (heel rise); the toe share rises to 1 at toe-off.
- Exported response: load ÷ body weight (relative units), plus white noise (0.03 × noise), limited to 0–1.2 (saturation). Zero outside contact.
- **Electrical chain** (`fsrSimulator.ts`, used in the FSR principles experiment): resistance `R = max(200 Ω, 500 kΩ / (1 + 3·F))`, so conductance rises roughly in proportion to force above a small actuation force [Interlink FSR 400 integration guide]. Divider output `V = 5 V × 3.3 kΩ / (3.3 kΩ + R)`; 10-bit ADC. Hysteresis (unloading branch higher by up to 4·h·F_peak·f(1−f)) and creep (`1 + c·ln(1 + t)`) helpers are provided.
- **Mission artefacts** (`labMissions.ts`): offset (0.03) and noise in swing; cable-flex spikes (0.3–0.42); insole slip (slow heel loading on two of three contacts); connector dropouts (3 samples); creep drift (+0.18 across the recording).

## 9. Inertial sensor (IMU) model

- **Positions.** The foot is anchored to the ground in stance through its pivots (heel, then flat, then forefoot). The ankle follows a cubic Hermite path in swing between toe-off and the next contact, matching velocities at both ends. The shank and thigh hang from a hip that moves one stride length per stride with a vertical excursion of `clamp(0.012 + 0.012·v_E, 0.015, 0.04)` m, highest at mid-stance. Segment lengths are thigh 0.245H, shank 0.246H, foot 0.152H, ankle height 0.039H [Winter 2009].
- **Accelerometer.** Specific force in the sensor frame: `f = Rᵀ(a − g)`, with a from second differences of the sensor position (h = 2 ms) and the sensor frame rotated by the segment angle plus any misalignment. At rest it reads +1 g; in free fall 0.
- **Gyroscope.** Sagittal angular velocity = dψ/dt of the segment angle (central difference, h = 2 ms). Integrating it reproduces the foot angle (tested to < 3°).
- **Initial-contact transient** on the impacted limb: Gaussian of width 6 ms (foot), 10 ms (shank) or 18 ms (thigh), amplitude 70, 25 or 3 m/s² × speed factor × heel-load factor, starting at contact. Values are illustrative and chosen so that foot > shank > thigh, as impacts are attenuated up the leg.
- **Off-axis channels are illustrative**, not mechanically derived: accY (mediolateral body sway), gyroX (roll) and gyroZ (yaw) are sinusoids.
- **Measurement imperfections** (`sensor` input): misalignment about the mediolateral axis, mounting yaw (mixes X/Y and gyroX/gyroY), accelerometer and gyroscope bias, gyroscope bias random walk, range saturation (default ±16 g, ±2000 °/s), ADC resolution, white noise (acc 0.25/0.12/0.4 m/s², gyro 1.5/5/1.5 °/s × noise level).
- Typical outputs at 1.2 m/s: foot mid-swing angular velocity 450–520 °/s; foot accelerometer contact peak about 70–80 m/s²; thigh accelerations within about ±6 m/s².

## 9a. Ankle moment and power (planar inverse dynamics)

- Left foot only, during stance. The vertical and AP ground reaction forces act at the centre of pressure, which moves along the sole from the heel contact point to the metatarsal heads in proportion to the forefoot share of the load; with weak plantarflexors it progresses only 60% as far.
- Internal ankle moment (plantarflexor positive, N·m/kg) = [(x_COP − x_ankle)·F_vertical − (0 − y_ankle)·F_AP] / m. The foot's own mass and inertia are neglected.
- Ankle power (W/kg) = moment × plantarflexion angular velocity (positive = energy generated).
- Typical outputs at 1.2 m/s: peak plantarflexor moment ≈ 1.6 N·m/kg near 46% of the cycle; push-off power burst ≈ 4.5 W/kg near 52%, at the high end of commonly reported values; negative power (absorption) in mid-stance. **Not yet validated.**

## 10. Event detection and scoring

- Threshold crossings, hysteresis crossings (separate on/off levels plus a minimum state duration), local peaks with minimum spacing, and gyroscope zero crossings after mid-swing peaks.
- Events are matched one-to-one in time order within a tolerance (±60 ms by default). Reported: TP, FP, FN, precision, recall, F1, mean absolute timing error, signed bias (positive = late) and the SD of offsets.
- Mission points: `100 × F1 × (1 − 0.4·min(1, MAE/60 ms))`. The trailing moving average delays events by `(w − 1)/2` samples, which the score exposes.
- Stance-time symmetry index: `SI = |L − R| / (0.5·(L + R)) × 100` [Robinson 1987].

## 11. Known limitations

0. Validation so far covers vertical-force shape, stance and cadence in 8 older adults (insoles), and joint angles, force-plate force and gyroscope signals in one adult (§12). Ankle angle (r ≈ 0.72) and foot gyroscope (r ≈ 0.79) agree less well than hip, knee, shank and thigh (r ≈ 0.87–0.98). Ankle moment and power are not validated.

1. Validation is limited to the small datasets in item 0; landmark values are typical teaching values, not population means.
2. Running is not modelled; speeds above Fr = 0.5 are refused.
3. Reduced-gravity walking assumes dynamic similarity, which matches duty factor but not stride length [Donelan and Kram 1997].
4. Pelvis motion, arm swing and frontal- or transverse-plane kinematics are not modelled; off-axis IMU channels are illustrative.
5. Pathology patterns are parameterised scalings of the typical templates; they do not capture freezing, festination, circumduction or trunk lean.
6. Impact transients, IMU noise and sensor-imperfection values are illustrative, not taken from a specific device.
7. The foot's pre-swing angular velocity (about −500 to −700 °/s at 1.5–1.8 m/s) is probably higher than in measured data.
8. The step-length rule (0.413 × height) needs a confirmed source.

## 12. Validation (Study A, in progress)

Reproducible with `npm run validate`; reports in `docs/validation/`.

| Comparison | Data | Result (version 2.0.0) |
|---|---|---|
| Vertical-force shape, stance and cadence | PhysioNet *Gait in Parkinson's Disease*, 8 older controls, insoles | shape r ≈ 0.89; stance 62.4 vs 64.4%; cadence 105 vs 103 steps/min |
| Joint angles and force-plate force | OpenSim gait2354 example trial, 1 adult | hip r ≈ 0.98, knee r ≈ 0.98, ankle r ≈ 0.72; force peaks within 0.03 BW, shape r ≈ 0.98 |
| Sagittal gyroscope signals | OpenSim virtual IMU from the same trial's kinematics (`tools/opensim-pipeline/virtual_imu.py`) | foot r ≈ 0.79, shank r ≈ 0.87, thigh r ≈ 0.91 |

Two model changes were prompted by these comparisons and are disclosed in the reports: cadence no longer depends on age at a given speed, and baseline stance was raised to 62%. A multi-participant dataset with motion capture and inertial sensors is still needed for an independent test.

## References

- Alexander RM. Optimization and gaits in the locomotion of vertebrates. *Physiol Rev*. 1989;69(4):1199–1227. [doi:10.1152/physrev.1989.69.4.1199](https://doi.org/10.1152/physrev.1989.69.4.1199)
- Balasubramanian CK, Bowden MG, Neptune RR, Kautz SA. Relationship between step length asymmetry and walking performance in subjects with chronic hemiparesis. *Arch Phys Med Rehabil*. 2007;88(1):43–49. [doi:10.1016/j.apmr.2006.10.004](https://doi.org/10.1016/j.apmr.2006.10.004)
- Donelan JM, Kram R. The effect of reduced gravity on the kinematics of human walking: a test of the dynamic similarity hypothesis for locomotion. *J Exp Biol*. 1997;200(24):3193–3201. [doi:10.1242/jeb.200.24.3193](https://doi.org/10.1242/jeb.200.24.3193)
- Hausdorff JM. Gait dynamics in Parkinson's disease: common and distinct behavior among stride length, gait variability, and fractal-like scaling. *Chaos*. 2009;19(2):026113. [doi:10.1063/1.3147408](https://doi.org/10.1063/1.3147408)
- Hebenstreit F, Leibold A, Krinner S, Welsch G, Lochmann M, Eskofier BM. Effect of walking speed on gait sub phase durations. *Hum Mov Sci*. 2015;43:118–124. [doi:10.1016/j.humov.2015.07.009](https://doi.org/10.1016/j.humov.2015.07.009)
- Himann JE, Cunningham DA, Rechnitzer PA, Paterson DH. Age-related changes in speed of walking. *Med Sci Sports Exerc*. 1988;20(2):161–166. [doi:10.1249/00005768-198820020-00010](https://doi.org/10.1249/00005768-198820020-00010)
- Interlink Electronics. FSR 400 Series Integration Guide. [interlinkelectronics.com](https://www.interlinkelectronics.com/downloads/integration-guides/fsr-400-series-integration-guide.pdf)
- Keller TS, Weisberger AM, Ray JL, Hasan SS, Shiavi RG, Spengler DM. Relationship between vertical ground reaction force and speed during walking, slow jogging, and running. *Clin Biomech*. 1996;11(5):253–259. [doi:10.1016/0268-0033(95)00068-2](https://doi.org/10.1016/0268-0033(95)00068-2)
- Kram R, Domingo A, Ferris DP. Effect of reduced gravity on the preferred walk-run transition speed. *J Exp Biol*. 1997;200(4):821–826. [doi:10.1242/jeb.200.4.821](https://doi.org/10.1242/jeb.200.4.821)
- Mariani B, Hoskovec C, Rochat S, Büla C, Penders J, Aminian K. 3D gait assessment in young and elderly subjects using foot-worn inertial sensors. *J Biomech*. 2010;43(15):2999–3006. [doi:10.1016/j.jbiomech.2010.07.003](https://doi.org/10.1016/j.jbiomech.2010.07.003)
- Oberg T, Karsznia A, Oberg K. Basic gait parameters: reference data for normal subjects, 10–79 years of age. *J Rehabil Res Dev*. 1993;30(2):210–223. PMID 8035350.
- Perry J, Burnfield JM. *Gait Analysis: Normal and Pathological Function*. 2nd ed. SLACK; 2010.
- Robinson RO, Herzog W, Nigg BM. Use of force platform variables to quantify the effects of chiropractic manipulation on gait symmetry. *J Manipulative Physiol Ther*. 1987;10(4):172–176. PMID 2958572.
- Seth A, Hicks JL, Uchida TK, et al. OpenSim: simulating musculoskeletal dynamics and neuromuscular control to study human and animal movement. *PLoS Comput Biol*. 2018;14(7):e1006223. [doi:10.1371/journal.pcbi.1006223](https://doi.org/10.1371/journal.pcbi.1006223)
- Winter DA. *Biomechanics and Motor Control of Human Movement*. 4th ed. Wiley; 2009.
