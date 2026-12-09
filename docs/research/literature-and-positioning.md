# Related work, positioning and claims (working notes)

This is a scoping summary, not a systematic review. A systematic search (for example PRISMA-guided, across PubMed, ERIC, Scopus and IEEE Xplore) is still required before the gap below can be claimed in a paper.

## 1. Related tools

| Tool | What it offers | Relation to KinetraxLearn |
|---|---|---|
| BodyWorks (Martay, Martay and Carpes, 2021) | Free, low-bandwidth interactive online tools for physiology, motor control and biomechanics teaching, in three languages | Closest educational tool; covers movement and muscle topics broadly rather than the wearable-sensor workflow. No learning-outcome evaluation reported in the paper. |
| OpenSim (Seth et al., 2018) | Research-grade musculoskeletal modelling and simulation, with tutorials | Scientific benchmark; KinetraxLearn uses it offline for validation (virtual IMU) rather than competing with it. |
| Stanford *Biomechanics of Movement* teaching resources | Course materials and simulations | Lecture-oriented resources. |
| UVic interactive learning laboratories in undergraduate biomechanics | Interactive laboratories built on complex models | Laboratory-style teaching of biomechanics models. |
| Virtual Labs (India) | Structured virtual practicals across engineering subjects | Benchmark for practical structure and accessibility at scale. |

## 2. What the evidence says

- **Wearable gait event detection.** A systematic review of real-time gait detection found that heel strike and toe-off are the most sought events, IMUs on the shank and foot are the most common sensors, insole pressure sensors are the most common reference, rule-based threshold and peak methods dominate, and fewer than one-third of methods were validated on pathological gait (Prasanth et al., 2021). The lab's missions teach exactly these choices, including evaluation against a reference with F1, timing error and bias.
- **Gamification and serious games in health-professions education.** Evidence is promising but mostly low quality; most studies lack well-defined control groups or theory (Gentry et al., 2019; van Gaalen et al., 2021). Combining assessment with challenge attributes increased use of learning material (van Gaalen et al., 2021).
- **Study design.** Media-comparison studies (digital tool versus usual teaching) are confounded; within-medium comparisons of one design feature are interpretable (Cook, 2005). This motivates the replay-versus-summary feedback trial (`study-protocol.md`).
- **Measurement methods taught.** Agreement by Bland–Altman analysis rather than correlation (Bland and Altman, 1986); ICC forms and reporting (Shrout and Fleiss, 1979; Koo and Li, 2016).
- **Gait variability in Parkinson's disease** (Hausdorff, 2009) and **reduced-gravity locomotion** (Kram, Domingo and Ferris, 1997; Donelan and Kram, 1997) underpin specific modules.

## 3. Candidate gap and positioning

> Existing tools teach biomechanics concepts or provide research-grade simulation, but we found no openly available, browser-based teaching tool that takes learners through the whole wearable gait-analysis workflow: gait mechanics → sensor choice and placement → simulated acquisition with realistic imperfections → signal processing and event detection → validation against a reference → analysis of measured recordings. *(To be confirmed by a systematic search.)*

Suggested titles:
- *KinetraxLearn: a gamified virtual laboratory for wearable-sensor gait biomechanics — development and technical validation*
- (after Study B) *Does annotated replay feedback improve transfer in a gamified gait-sensing laboratory? A randomised controlled trial*

## 4. Claims to avoid until there is evidence

Improved learning or retention; superiority to other labs or to usual teaching; replacing a physical gait laboratory; clinical or diagnostic usefulness; accessibility compliance (no formal audit yet); calling the simulator "physics-based" beyond what `MODEL.md` documents (vertical force balance, kinematic consistency and planar inverse dynamics are enforced; muscle dynamics are not simulated).

## 5. Other notes

- **Images.** Do not reuse images from third-party sites (including those linked in the external audit) without checking each licence; generate figures from the app or validation scripts instead.
- **Scores.** The 0–10 ratings in the external audit are opinions and must not be cited.
- **Citation recency.** The manuscript workflow's five-year recency rule conflicts with foundational sources (Bland and Altman, 1986; Shrout and Fleiss, 1979; Perry and Burnfield, 2010; Winter, 2009; Kram et al., 1997). These are cited because they define the methods or data; they should be exempt from replacement.

## References (verified in PubMed unless marked)

- Bland JM, Altman DG. Statistical methods for assessing agreement between two methods of clinical measurement. *Lancet*. 1986;1(8476):307–310. PMID 2868172.
- Cook DA. The research we still are not doing: an agenda for the study of computer-based learning. *Acad Med*. 2005;80(6):541–548. doi:10.1097/00001888-200506000-00005
- Donelan JM, Kram R. The effect of reduced gravity on the kinematics of human walking. *J Exp Biol*. 1997;200(24):3193–3201. doi:10.1242/jeb.200.24.3193
- Gentry SV, Gauthier A, L'Estrade Ehrstrom B, et al. Serious gaming and gamification education in health professions: systematic review. *J Med Internet Res*. 2019;21(3):e12994. doi:10.2196/12994
- Goldberger AL, Amaral LAN, Glass L, et al. PhysioBank, PhysioToolkit, and PhysioNet. *Circulation*. 2000;101(23):e215–e220. (not re-verified here)
- Hausdorff JM. Gait dynamics in Parkinson's disease. *Chaos*. 2009;19(2):026113. doi:10.1063/1.3147408
- Koo TK, Li MY. A guideline of selecting and reporting intraclass correlation coefficients for reliability research. *J Chiropr Med*. 2016;15(2):155–163. doi:10.1016/j.jcm.2016.02.012
- Kram R, Domingo A, Ferris DP. Effect of reduced gravity on the preferred walk-run transition speed. *J Exp Biol*. 1997;200(4):821–826. doi:10.1242/jeb.200.4.821
- Martay JLB, Martay H, Carpes FP. BodyWorks: interactive interdisciplinary online teaching tools for biomechanics and physiology teaching. *Adv Physiol Educ*. 2021;45(4):715–719. doi:10.1152/advan.00069.2021
- Prasanth H, Caban M, Keller U, et al. Wearable sensor-based real-time gait detection: a systematic review. *Sensors*. 2021;21(8):2727. doi:10.3390/s21082727
- Seth A, Hicks JL, Uchida TK, et al. OpenSim: simulating musculoskeletal dynamics and neuromuscular control to study human and animal movement. *PLoS Comput Biol*. 2018;14(7):e1006223. doi:10.1371/journal.pcbi.1006223
- Shrout PE, Fleiss JL. Intraclass correlations: uses in assessing rater reliability. *Psychol Bull*. 1979;86(2):420–428. doi:10.1037/0033-2909.86.2.420
- van Gaalen AEJ, Brouwer J, Schönrock-Adema J, et al. Gamification of health professions education: a systematic review. *Adv Health Sci Educ Theory Pract*. 2021;26(2):683–711. doi:10.1007/s10459-020-10000-3
- Yogev G, Giladi N, Peretz C, et al. Dual tasking, gait rhythmicity, and Parkinson's disease. *Eur J Neurosci*. 2005;22:1248–1256. (not re-verified here)
