import type { GaitData, GaitSignals } from './syntheticGait';

const COLUMNS = [
  ['time_s', 'timeArray'],
  ['acc_x_m_s2', 'accX'],
  ['acc_y_m_s2', 'accY'],
  ['acc_z_m_s2', 'accZ'],
  ['gyro_x_deg_s', 'gyroX'],
  ['gyro_y_deg_s', 'gyroY'],
  ['gyro_z_deg_s', 'gyroZ'],
  ['right_acc_x_m_s2', 'rightAccX'],
  ['right_acc_z_m_s2', 'rightAccZ'],
  ['right_gyro_y_deg_s', 'rightGyroY'],
  ['fsr_heel_relative', 'fsrHeel'],
  ['fsr_toe_relative', 'fsrToe'],
  ['right_fsr_heel_relative', 'rightFsrHeel'],
  ['right_fsr_toe_relative', 'rightFsrToe'],
  ['hip_angle_deg', 'hipAngle'],
  ['knee_angle_deg', 'kneeAngle'],
  ['ankle_angle_deg', 'ankleAngle'],
  ['grf_vertical_n', 'grfVertical'],
  ['grf_ap_n', 'grfAP'],
  ['grf_ml_n', 'grfML'],
  ['right_grf_vertical_n', 'rightGrfVertical'],
  ['right_grf_ap_n', 'rightGrfAP'],
  ['right_grf_ml_n', 'rightGrfML'],
  ['com_acc_z_m_s2', 'comAccZ'],
  ['foot_angle_deg', 'footAngle'],
  ['ankle_moment_n_m_kg', 'ankleMoment'],
  ['ankle_power_w_kg', 'anklePower'],
  ['left_contact', 'leftContact'],
  ['right_contact', 'rightContact'],
  ['cycle_fraction', 'phase'],
  ['right_hip_angle_deg', 'hipAngleRight'],
  ['right_knee_angle_deg', 'kneeAngleRight'],
  ['right_ankle_angle_deg', 'ankleAngleRight'],
] satisfies ReadonlyArray<readonly [string, keyof GaitSignals]>;

export function createGaitCsv({ signals }: GaitData): Blob {
  const channels = COLUMNS.map(([, signal]) => signals[signal]);
  const parts = [`sample_index,${COLUMNS.map(([header]) => header).join(',')}\r\n`];
  const rowsPerPart = 2048;

  for (let start = 0; start < signals.timeArray.length; start += rowsPerPart) {
    const rows: string[] = [];
    const end = Math.min(start + rowsPerPart, signals.timeArray.length);

    for (let i = start; i < end; i++) {
      rows.push(`${i},${channels.map((channel) => Number(channel[i])).join(',')}\r\n`);
    }

    parts.push(rows.join(''));
  }

  return new Blob(parts, { type: 'text/csv;charset=utf-8' });
}
