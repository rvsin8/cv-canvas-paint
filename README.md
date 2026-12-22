# Air Draw

A local webcam/video drawing tool using MediaPipe Hands. Raise only the index
finger to stamp magenta paint, all four non-thumb fingers to clear, and press
`q` to stop. The app does not start a camera implicitly.

## Run

Use Python 3.10–3.12 in a clean virtual environment. This project intentionally
pins the legacy MediaPipe Hands API; recent MediaPipe releases removed
`mp.solutions` ([Google's migration guide](https://ai.google.dev/edge/mediapipe/solutions/guide)).
Do not install both OpenCV wheels into the same environment.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py --camera 0
```

The camera command explicitly accesses the selected local device. Grant camera
permission only on a device you are allowed to use. Alternatively, supply a
local recording you have permission to process (the frame is mirrored, like
the original webcam view):

```sh
python main.py --video /path/to/hand-recording.mp4 --out drawings.mp4 --no-display
```

Use `--max-frames 100` for a bounded recording check. Output must be a new
file. Failed camera reads, unreadable files and incompatible dependencies
produce a nonzero exit with an explanation; camera/model/writer resources
are closed even on errors.

## Offline control verification

```sh
python main.py --demo --out synthetic-control.mp4
python -m unittest discover -s tests -v
```

The demo generates exactly 45 frames with supplied synthetic landmarks,
including draw/hold/clear. It checks the canvas interaction and MP4 output,
**not whether MediaPipe recognizes real hands**. A real webcam and a labeled
authorized hand recording are not included. No real camera recognition,
gesture accuracy, device compatibility or real-time performance claim is made.

[Stroke Studio practice](https://github.com/rvsin8/cv-canvas-paint/tree/ux/stroke-studio-practice-dec21)
is a separate browser trace experiment; it does not verify the Python tracker.
