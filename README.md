# Air Draw

A local computer-vision canvas using MediaPipe Hands and OpenCV. Raise only the index finger to stamp magenta paint, raise all four non-thumb fingers to clear, and press `q` to stop. Camera access requires an explicit command.

![Actual synthetic demo frames showing drawn ink, held ink and a cleared canvas](docs/synthetic-control.png)

*Decoded frames 24, 35 and 36 from the 45-frame synthetic CLI demo. Supplied landmarks; no camera or ML inference.*

## Run

Use Python 3.10–3.12, with the pinned legacy MediaPipe Hands API ([migration guide](https://ai.google.dev/edge/mediapipe/solutions/guide)). Avoid installing both OpenCV wheels.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt

# Test local canvas and video export without a camera:
python main.py --demo --out synthetic-control.mp4

# Use only an authorized camera or existing local recording:
python main.py --camera 0
python main.py --video /path/to/hand-recording.mp4 --out drawings.mp4 --no-display
```

Outputs must be new MP4 files; use `--max-frames 100` for a bounded recording check. Errors exit nonzero and close acquired resources.

## Stroke Studio

[Browser tracing practice](stroke-studio/README.md) uses keyboard or pointer input and ordered checkpoints. Serve locally with `python -m http.server 8788 --bind 127.0.0.1 --directory stroke-studio`. Its optional camera is a mirror only, not hand tracking.

## Checks and limits

```sh
python -m unittest discover -s tests -v
node --test stroke-studio/*.test.mjs
```

The synthetic demo and controller tests verify gestures, drawing/export, resource cleanup and input behavior. A separate regression runs the actual pinned MediaPipe model through the CLI on twelve generated blank video frames and checks that no magenta drawing appears. That is a negative-control runtime test, not recognition accuracy. Real hand recognition, physical camera compatibility and real-time performance remain unverified.
