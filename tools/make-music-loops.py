#!/usr/bin/env python3
"""Turn the ElevenLabs music tracks into the game's looping files (audio/music/*.m4a).

    python3 tools/make-music-loops.py "Meadow Clubhouse.mp3" "Meadow Maths.mp3" "Meadow Words.mp3"

Needs ffmpeg and numpy. For each track it:
  1. cuts the loop (LOOPS below): from loop_start to loop_end, a whole number of bars,
  2. crossfades the last bar before loop_end into the bar before loop_start, so the music runs straight on at the join,
  3. keeps one more second after loop_end (what follows loop_start), because AAC encoders pad the end of a file and
     the player must never reach that padding,
  4. sets every track to the same loudness (-18 LUFS), and
  5. saves AAC at 128 kbps (about 1.2 to 1.5 MB each).
Then it prints the loop points for TRACKS in js/meadow-music.js.

The loop points were found on 4 December 2026 by comparing the sound (chroma and mel spectrum) of every possible join,
and keeping the best match whose length is a whole number of bars: Clubhouse 26 bars at 92 BPM, Maths 28 bars at
96 BPM, Words 34 bars at 92 BPM. Beat tracking across the joins showed no stumble. A new track needs new loop points.
"""
import json, subprocess, sys
import numpy as np

SR = 44100
LOOPS = {  # name: (which file on the command line, loop start, loop end, one bar in seconds)
    'clubhouse': (0, 7.84, 75.66, 60 / 92 * 4),
    'maths-map': (1, 4.74, 74.74, 60 / 96 * 4),
    'words-map': (2, 14.73, 103.43, 60 / 92 * 4),  # "Sunny Story Path", the brighter take (6 December 2026)
}
LUFS = -18


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()


def loudness(path_or_raw, raw=False):
    args = ['ffmpeg', '-hide_banner', '-nostats'] + (['-f', 'f32le', '-ar', str(SR), '-ac', '2'] if raw else []) + \
           ['-i', path_or_raw, '-af', 'ebur128', '-f', 'null', '-']
    out = subprocess.run(args, capture_output=True, text=True).stderr
    summary = out[out.rfind('Integrated loudness'):]
    return float(summary.split('I:')[1].split('LUFS')[0])


def main(files):
    if len(files) != 3:
        sys.exit(__doc__)
    points = {}
    for name, (i, start, end, bar) in LOOPS.items():
        y = load(files[i]); mono = y.mean(1)
        S, E = int(start * SR), int(end * SR)
        # nudge the end by up to 25 ms so the waveform before it lines up with the waveform before the start
        w = int(0.08 * SR); ref = mono[S - w:S]
        shifts = range(-int(0.025 * SR), int(0.025 * SR))
        E += max(shifts, key=lambda d: np.dot(ref, mono[E + d - w:E + d]) / (np.linalg.norm(mono[E + d - w:E + d]) + 1e-9))
        X = int(min(bar, 2.6) * SR)
        t = np.linspace(0, 1, X)[:, None]
        z = y[:E].copy()
        z[E - X:E] = y[E - X:E] * np.cos(t * np.pi / 2) + y[S - X:S] * np.sin(t * np.pi / 2)  # equal-power crossfade
        z = np.concatenate([z, y[S:S + SR]])
        tmp = f'/tmp/meadow-music-{name}.f32'
        z.astype(np.float32).tofile(tmp)
        gain = LUFS - loudness(tmp, raw=True)
        out = f'audio/music/{name}.m4a'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', tmp,
                        '-af', f'volume={gain:.2f}dB', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out], check=True)
        points[name] = {'loopStart': round(S / SR, 6), 'loopEnd': round(E / SR, 6)}
        print(f'{out}: loop {S / SR:.2f} to {E / SR:.2f} s, gain {gain:+.1f} dB')
    print(json.dumps(points, indent=1))


if __name__ == '__main__':
    main(sys.argv[1:])
