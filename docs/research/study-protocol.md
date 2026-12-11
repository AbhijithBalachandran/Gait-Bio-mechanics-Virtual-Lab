# Study protocol (draft): does annotated replay feedback improve transfer in a gamified gait-sensing lab?

**Status.** Draft for ethics review. Not yet approved. Placeholders are marked ⟨…⟩.

## 1. Rationale

Comparing a digital learning tool with "usual teaching" confounds the medium with content, time on task and novelty (Cook, 2005). This study therefore compares two versions of the same lab that differ in one design feature: the feedback learners receive after each event-detection mission. Reviews of gamification in health-professions education report promising but low-quality evidence and call for controlled, theory-driven comparisons (Gentry et al., 2019; van Gaalen et al., 2021).

## 2. Research questions and hypotheses

- **RQ1 (primary).** Does annotated replay feedback (seeing each missed and extra detection on the waveform) improve transfer performance on an unseen recording more than score-summary feedback?
  *H1: transfer points on the capstone mission are higher in the replay arm.*
- **RQ2.** Does it improve conceptual understanding? *H2: post-test concept scores, adjusted for pre-test, are higher in the replay arm.*
- **RQ3.** Do the arms differ in usability (SUS) and cognitive load?

## 3. Design

Two-arm, parallel-group, individually randomised controlled trial within one course. Allocation 1:1 to **summary** or **replay** feedback, generated on the participant's device at enrolment by a cryptographic random number generator (`allocateArm` in `src/research/researchLog.ts`). Everything else is identical.

## 4. Participants

Undergraduate students enrolled in ⟨course⟩ at ⟨institution⟩. Inclusion: age 18 or over, enrolled in the course, consent. Exclusion: previous use of KinetraxLearn research mode. Participation is voluntary and does not affect grades.

## 5. Procedure

| Session | Activity | Approx. time |
|---|---|---|
| 1 | Information sheet, consent, enrolment with study code; pre-test (15 items) | 25 min |
| 1–2 | Modules 1, 4 and 6 of the lab; Signal Detective missions (feedback by arm) | 2–3 h self-paced over 1 week |
| 2 | Capstone mission (Anti-Gravity Lab, final experiment) on its transfer recording | 20 min |
| 2 | Post-test (same 15 items, shuffled), SUS, cognitive load scale | 25 min |
| 3 (optional, +4 weeks) | Delayed post-test; transfer task on measured recordings (Studio → Real Recordings, hidden-label challenge) | 25 min |

Participants export their study file at the end of each session and upload it to ⟨secure institutional storage⟩.

## 6. Outcomes

| Outcome | Measure | Source in the app |
|---|---|---|
| Primary: transfer | Points on the capstone transfer recording (F1 × timing factor, 0–100) | `mission` events, item `transfer` |
| Conceptual understanding | Post-test % correct, adjusted for pre-test | `assessment` events |
| Retention and real-data transfer | Delayed post-test; hidden-label accuracy on measured recordings | `assessment`, `activity` (`lab-real`) |
| Usability | System Usability Scale (Brooke, 1996) | `questionnaire` (`sus`) |
| Cognitive load | Ten-item cognitive load instrument (Leppink et al., 2013), on paper or a form | collected separately |
| Process | Attempts, time on step, practice checks before locking | `step-attempt`, `mission` |

## 7. Sample size

For the primary outcome, detecting a standardised difference of d = 0.5 with 80% power at two-sided α = 0.05 needs 64 participants per arm (128 in total); allowing for 15% attrition, recruit 76 per arm (152 in total). If the available cohort is smaller, run the study as a pilot (15–30 participants) to estimate variance, attrition and feasibility, and report it as such.

## 8. Analysis

- Use the first completed concept-test session for each enrollment and phase (pre, post, delayed). Link item rows by session ID. A start without a total is incomplete. Preserve repeats and incomplete sessions in the audit record. Earlier exports without session identifiers require separate review.
- Primary: ANCOVA of transfer points by arm, with pre-test score as covariate; report the adjusted mean difference with its 95% confidence interval.
- Secondary: ANCOVA of post-test scores (covariate pre-test); Mann–Whitney tests or ordinal models for SUS and cognitive load if not normally distributed.
- Intention-to-treat by allocated arm; sensitivity analysis of complete cases.
- Concept-test reliability (internal consistency) and item difficulty reported, since the items are not yet validated.

## 9. Data management and ethics

- Pseudonymous study codes only; no names or contact details in the app or the study files. The key linking codes to names stays with ⟨research lead⟩ on ⟨secure storage⟩.
- The app stores the study log only on the participant's device until they export it; withdrawal deletes it.
- Retention: ⟨period⟩, per institutional policy. Access: research team only.
- Approval: ⟨ethics committee, reference⟩ before recruitment.

## 10. Threats to validity

- The concept test is new; content validity will be checked by an expert panel (`content-validity-form.md`) before the study.
- Learners in the same class may share settings (contamination); the capstone transfer recording is the same for everyone, so its seed should be changed for the study cohort.
- Device timing varies; timing results are reported as relative, not absolute.

## References

- Brooke J. SUS: a "quick and dirty" usability scale. In: Jordan PW, et al., editors. *Usability Evaluation in Industry*. Taylor & Francis; 1996. p. 189–194.
- Cook DA. The research we still are not doing: an agenda for the study of computer-based learning. *Acad Med*. 2005;80(6):541–548. doi:10.1097/00001888-200506000-00005
- Gentry SV, Gauthier A, L'Estrade Ehrstrom B, et al. Serious gaming and gamification education in health professions: systematic review. *J Med Internet Res*. 2019;21(3):e12994. doi:10.2196/12994
- Leppink J, Paas F, Van der Vleuten CPM, Van Gog T, Van Merriënboer JJG. Development of an instrument for measuring different types of cognitive load. *Behav Res Methods*. 2013;45(4):1058–1072. doi:10.3758/s13428-013-0334-1
- van Gaalen AEJ, Brouwer J, Schönrock-Adema J, et al. Gamification of health professions education: a systematic review. *Adv Health Sci Educ Theory Pract*. 2021;26(2):683–711. doi:10.1007/s10459-020-10000-3
