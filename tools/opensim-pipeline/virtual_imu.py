#!/usr/bin/env python3
"""Virtual IMU signals from measured walking kinematics with OpenSim.

Poses the OpenSim gait2354 example subject (subject01_simbody.osim) with its inverse-kinematics
result (subject01_walk1_ik.mot), then computes, for sensors on the right foot (calcn_r), shank
(tibia_r) and thigh (femur_r):
  * angular velocity in the sensor frame, from finite differences of the segment orientation;
  * specific force f = R^T (a - g), from finite differences of the sensor position.

Inputs are downloaded into node_modules/.tmp/opensim-example/ (the example files carry no licence,
so they are not redistributed). Output: virtual_imu.json in the same folder, read by
tools/validation/opensimExample.ts.

Requires: conda create -n opensim -c opensim-org opensim  (OpenSim 4.5 or later, NumPy).
Usage:    conda run -n opensim python tools/opensim-pipeline/virtual_imu.py
"""
import hashlib
import json
import math
import pathlib
import urllib.request

import numpy as np
import opensim as osim

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / 'node_modules' / '.tmp' / 'opensim-example'
MANIFEST = json.loads((ROOT / 'tools/validation/opensim-inputs.json').read_text())
SOURCE = f"https://raw.githubusercontent.com/opensim-org/opensim-models/{MANIFEST['revision']}/"
# Sensor locations in each body frame (m): x anterior, y superior, z lateral (right side).
SENSORS = {
    'foot': ('calcn_r', (0.10, 0.04, 0.0)),
    'shank': ('tibia_r', (0.03, -0.20, 0.0)),
    'thigh': ('femur_r', (0.04, -0.20, 0.0)),
}


def fetch(name: str) -> pathlib.Path:
    path = CACHE / name
    spec = MANIFEST["files"][name]
    if path.exists():
        data = path.read_bytes()
    else:
        CACHE.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SOURCE + spec['path'], timeout=120) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != spec["sha256"]:
        raise ValueError(f"Checksum mismatch: {name}")
    if not path.exists():
        path.write_bytes(data)
    return path


def read_mot(path: pathlib.Path):
    lines = path.read_text().splitlines()
    end = next(i for i, line in enumerate(lines) if line.strip() == 'endheader')
    header = lines[end + 1].split()
    data = np.array([[float(x) for x in line.split()] for line in lines[end + 2:] if line.strip()])
    return header, data


def main() -> None:
    model = osim.Model(str(fetch('subject01_simbody.osim')))
    state = model.initSystem()
    header, data = read_mot(fetch('subject01_walk1_ik.mot'))
    times = data[:, 0]
    coordinates = model.getCoordinateSet()
    gravity = np.array([0.0, -9.80665, 0.0])

    positions = {name: [] for name in SENSORS}
    rotations = {name: [] for name in SENSORS}
    for row in data:
        for j, label in enumerate(header[1:], start=1):
            if not coordinates.contains(label):
                continue
            coordinate = coordinates.get(label)
            value = row[j]
            if coordinate.getMotionType() == 1:  # rotational coordinates are reported in degrees
                value = math.radians(value)
            coordinate.setValue(state, value, False)
        model.assemble(state)
        model.realizePosition(state)
        for name, (body_name, offset) in SENSORS.items():
            body = model.getBodySet().get(body_name)
            station = osim.Vec3(*offset)
            location = body.findStationLocationInGround(state, station)
            positions[name].append([location.get(i) for i in range(3)])
            rotation = body.getTransformInGround(state).R()
            rotations[name].append([[rotation.get(r, c) for c in range(3)] for r in range(3)])

    dt = float(np.median(np.diff(times)))
    output = {'source': 'OpenSim gait2354 example, subject01_walk1 (inverse kinematics)', 'sampleRate': 1 / dt,
              'time': times[1:-1].tolist(), 'sensors': {}}
    for name in SENSORS:
        p = np.array(positions[name])
        r = np.array(rotations[name])
        acceleration = (p[2:] - 2 * p[1:-1] + p[:-2]) / dt ** 2
        gyro, specific = [], []
        for k in range(1, len(r) - 1):
            # Angular velocity from the orientation change: skew(w) ≈ (R(t+h) R(t-h)^T - I) / (2h), in ground.
            delta = r[k + 1] @ r[k - 1].T
            w_ground = np.array([delta[2, 1] - delta[1, 2], delta[0, 2] - delta[2, 0], delta[1, 0] - delta[0, 1]]) / (4 * dt)
            gyro.append((r[k].T @ w_ground).tolist())
            specific.append((r[k].T @ (acceleration[k - 1] - gravity)).tolist())
        output['sensors'][name] = {
            'gyro_deg_s': np.degrees(np.array(gyro)).round(2).tolist(),
            'acc_m_s2': np.array(specific).round(3).tolist(),
        }
    (CACHE / 'virtual_imu.json').write_text(json.dumps(output))
    for name in SENSORS:
        g = np.array(output['sensors'][name]['gyro_deg_s'])
        print(name, 'sagittal gyro (z) range', g[:, 2].min().round(0), g[:, 2].max().round(0), 'deg/s')


if __name__ == '__main__':
    main()
