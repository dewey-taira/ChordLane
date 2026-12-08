#!/usr/bin/env python3
"""chart2json.py — convert ChordLane text charts into chordlane-data.json.

Usage:
    python3 tools/chart2json.py song1.chart [song2.chart ...] -o chordlane-data.json

Chart format (one or more songs per file):

    song: My Song            # starts a new song
    bpm: 120                 # shown in the header (display only)
    locator: My Song         # Arrangement locator whose name starts with this text
                             #   (default: the song name)
    start: 33.1.1            # optional fixed start (bar.beat.sixteenth, 4/4 from bar 1)
                             #   or  start_beat: 128   (quarter notes from 1.1.1)

    [Intro] x2               # a part; "x2" = played twice
    Am | G | F | E7          # bars are separated by "|"
    Am G | Am F@3 E7@4 | %  # several chords: spread evenly, or "@beat" (1-based);
                             #   with @beat, the first chord may omit it (= beat 1)
    2/4: E7                  # a bar of another length: "<beats>/4:" prefix
                             # "%" repeats the previous bar
Lines starting with "#" and text after " #" are comments.
"""
import argparse, json, re, sys

BAR_RE = re.compile(r'^\s*(\d+(?:\.\d+)?)/4\s*:\s*(.*)$')
PART_RE = re.compile(r'^\[(.+?)\]\s*(?:[xX×]\s*(\d+))?\s*$')


def parse_start(v):
    p = [float(x) for x in v.strip().split('.')]
    while len(p) < 3:
        p.append(1)
    return (p[0] - 1) * 4 + (p[1] - 1) + (p[2] - 1) / 4.0


def parse_bar(tok, prev, where):
    tok = tok.strip()
    if not tok:
        return None
    if tok == '%':
        if prev is None:
            raise ValueError(f'{where}: "%" with no previous bar')
        return json.loads(json.dumps(prev))
    length = 4.0
    m = BAR_RE.match(tok)
    if m:
        length = float(m.group(1)); tok = m.group(2)
    items = tok.split()
    if not items:
        raise ValueError(f'{where}: empty bar')
    chords, free = [], []
    for it in items:
        if '@' in it:
            name, beat = it.rsplit('@', 1)
            off = float(beat) - 1
            if not (0 <= off < length):
                raise ValueError(f'{where}: beat {beat} outside a {length:g}-beat bar')
            chords.append([off, name])
        else:
            free.append(it)
    if free and chords:
        # with explicit @beats, only the first chord may omit it (it starts on beat 1)
        if len(free) > 1 or items[0] != free[0]:
            raise ValueError(f'{where}: when using "@beat", only the first chord of the bar may omit it')
        chords.append([0.0, free[0]])
        free = []
    if free:
        step = length / len(free)
        chords = [[round(i * step, 4), n] for i, n in enumerate(free)]
    chords.sort(key=lambda c: c[0])
    if chords[0][0] != 0:
        raise ValueError(f'{where}: the first chord of a bar must start on beat 1')
    bar = {'chords': chords}
    if length != 4:
        bar['len'] = length
    return bar


def parse(text, fname):
    songs, song, part = [], None, None
    for ln, raw in enumerate(text.splitlines(), 1):
        line = raw.split(' #', 1)[0].rstrip()
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        where = f'{fname}:{ln}'
        s = line.strip()
        m = re.match(r'^(song|bpm|locator|start|start_beat)\s*:\s*(.*)$', s, re.I)
        if m:
            key, val = m.group(1).lower(), m.group(2).strip()
            if key == 'song':
                song = {'name': val, 'sections': []}; songs.append(song); part = None
            elif song is None:
                raise ValueError(f'{where}: "{key}:" before "song:"')
            elif key == 'bpm':
                song['bpm'] = float(val) if '.' in val else int(val)
            elif key == 'locator':
                song['locator'] = val
            elif key == 'start':
                song['start_beat'] = parse_start(val)
            else:
                song['start_beat'] = float(val)
            continue
        m = PART_RE.match(s)
        if m:
            if song is None:
                raise ValueError(f'{where}: part before "song:"')
            part = {'name': m.group(1).strip(), 'repeat': int(m.group(2) or 1), 'bars': []}
            song['sections'].append(part)
            continue
        if part is None:
            raise ValueError(f'{where}: chords before a [Part] header')
        prev = part['bars'][-1] if part['bars'] else None
        for tok in s.split('|'):
            b = parse_bar(tok, prev, where)
            if b is not None:
                part['bars'].append(b); prev = b
    for sg in songs:
        for p in sg['sections']:
            if not p['bars']:
                raise ValueError(f'{fname}: part [{p["name"]}] in "{sg["name"]}" has no bars')
    return songs


def main():
    ap = argparse.ArgumentParser(description='Convert ChordLane charts to chordlane-data.json')
    ap.add_argument('charts', nargs='+')
    ap.add_argument('-o', '--output', default='chordlane-data.json')
    a = ap.parse_args()
    songs = []
    for f in a.charts:
        with open(f, encoding='utf-8') as fh:
            songs += parse(fh.read(), f)
    with open(a.output, 'w', encoding='utf-8') as fh:
        json.dump({'version': 1, 'songs': songs}, fh, ensure_ascii=False, indent=1)
    n_bars = sum(len(p['bars']) * p['repeat'] for s in songs for p in s['sections'])
    print(f'{a.output}: {len(songs)} song(s), {n_bars} bars')


if __name__ == '__main__':
    try:
        main()
    except ValueError as e:
        sys.exit(f'error: {e}')
