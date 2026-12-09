#!/usr/bin/env python3
"""Download and convert PhysioNet "Gait in Parkinson's Disease" insole recordings for KinetraxLearn.

Source: https://physionet.org/content/gaitpdb/1.0.0/  (DOI 10.13026/C24H3N)
License: Open Data Commons Attribution License v1.0. Redistribution requires attribution, which is
written to public/data/gaitpdb/ATTRIBUTION.md and shown in the app.

The script selects the first N controls and N people with Parkinson's disease from the Ga study
(usual walking, file suffix _01) with complete demographics, verifies each file against the
published SHA-256 checksums, and writes a 20 s excerpt per recording as compact JSON.

Usage:  python3 tools/datasets/gaitpdb.py [--per-group 8] [--out public/data/gaitpdb]
Standard library only.
"""
import argparse
import hashlib
import json
import pathlib
import urllib.request

BASE = 'https://physionet.org/files/gaitpdb/1.0.0/'
EXCERPT_START_S = 20
EXCERPT_LENGTH_S = 20
SAMPLE_RATE = 100


def fetch(name: str) -> bytes:
    with urllib.request.urlopen(BASE + name, timeout=60) as response:
        return response.read()


def number(text: str) -> float | None:
    try:
        value = float(text)
    except ValueError:
        return None
    return None if value != value else value


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument('--per-group', type=int, default=8)
    parser.add_argument('--out', default='public/data/gaitpdb')
    args = parser.parse_args()
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    checksums = {}
    for line in fetch('SHA256SUMS.txt').decode().splitlines():
        digest, _, name = line.partition(' ')
        checksums[name.strip().lstrip('*')] = digest.strip()

    lines = [line.split('\t') for line in fetch('demographics.txt').decode().splitlines() if line.strip()]
    header = {key: i for i, key in enumerate(lines[0])}
    chosen = {'Co': [], 'Pt': []}
    for row in lines[1:]:
        subject = row[0]
        group = 'Pt' if 'Pt' in subject else 'Co'
        if not subject.startswith('Ga') or len(chosen[group]) >= args.per_group:
            continue
        fields = {key: number(row[header[key]]) for key in ('Age', 'Height', 'Weight', 'Speed_01', 'HoehnYahr', 'Gender')}
        if any(fields[key] is None for key in ('Age', 'Height', 'Weight', 'Speed_01')):
            continue
        chosen[group].append((subject, fields))

    index = []
    for group, subjects in chosen.items():
        for subject, fields in subjects:
            name = f'{subject}_01.txt'
            raw = fetch(name)
            if hashlib.sha256(raw).hexdigest() != checksums.get(name):
                raise SystemExit(f'Checksum mismatch for {name}')
            rows = [[float(cell) for cell in line.split()] for line in raw.decode().splitlines() if line.strip()]
            start = EXCERPT_START_S * SAMPLE_RATE
            excerpt = rows[start:start + EXCERPT_LENGTH_S * SAMPLE_RATE]
            column = lambda j: [round(row[j]) for row in excerpt]
            record = {
                'id': subject,
                'group': 'parkinsons' if group == 'Pt' else 'control',
                'sex': 'male' if fields['Gender'] == 1 else 'female' if fields['Gender'] == 2 else 'other',
                'age': fields['Age'], 'height_m': fields['Height'], 'mass_kg': fields['Weight'],
                'speed_m_s': fields['Speed_01'],
                'hoehnYahr': fields['HoehnYahr'] if group == 'Pt' else None,
                'sampleRate': SAMPLE_RATE, 'startTime_s': EXCERPT_START_S, 'source': name,
                'units': 'N',
                # Sensor 1 is under the heel and sensor 8 under the forefoot (format.txt coordinates).
                'channels': {
                    'leftTotal': column(17), 'rightTotal': column(18),
                    'leftHeel': column(1), 'leftToe': column(8),
                    'rightHeel': column(9), 'rightToe': column(16),
                },
            }
            (out / f'{subject}.json').write_text(json.dumps(record, separators=(',', ':')))
            index.append({key: record[key] for key in ('id', 'group', 'sex', 'age', 'height_m', 'mass_kg', 'speed_m_s', 'hoehnYahr')})
            print('wrote', subject)

    (out / 'index.json').write_text(json.dumps({
        'dataset': 'PhysioNet Gait in Parkinson\'s Disease v1.0.0',
        'doi': '10.13026/C24H3N',
        'license': 'Open Data Commons Attribution License v1.0',
        'excerpt': f'{EXCERPT_LENGTH_S} s from t = {EXCERPT_START_S} s of usual walking (_01 files)',
        'recordings': index,
    }, indent=1))
    (out / 'ATTRIBUTION.md').write_text(
        "# Attribution\n\n"
        "These excerpts are derived from the PhysioNet database **Gait in Parkinson's Disease** (version 1.0.0), "
        "https://physionet.org/content/gaitpdb/1.0.0/, DOI 10.13026/C24H3N, made available under the "
        "Open Data Commons Attribution License v1.0 (https://opendatacommons.org/licenses/by/1-0/).\n\n"
        "Data from: Yogev G, Giladi N, Peretz C, Springer S, Simon ES, Hausdorff JM. Dual tasking, gait rhythmicity, "
        "and Parkinson's disease: which aspects of gait are attention demanding? Eur J Neurosci. 2005;22:1248-1256.\n\n"
        "PhysioNet: Goldberger AL, Amaral LAN, Glass L, et al. PhysioBank, PhysioToolkit, and PhysioNet: components of a "
        "new research resource for complex physiologic signals. Circulation. 2000;101(23):e215-e220. Current standard "
        "citation requested by PhysioNet: Pollard T, Moody BE, Lehman L, et al. PhysioNet as a global platform for "
        "biomedical research. Nature Health. 2026. doi:10.1038/s44360-026-00096-z\n\n"
        "Changes: 20 s excerpts, six of the nineteen columns (left and right totals, sensors 1 and 8 of each insole), "
        "rounded to whole newtons, and demographic fields from demographics.txt. Generated by tools/datasets/gaitpdb.py.\n")


if __name__ == '__main__':
    main()
