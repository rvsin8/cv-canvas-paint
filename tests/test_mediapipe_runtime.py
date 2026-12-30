"""Exercise the actual pinned hand model through the CLI without accessing a camera."""
import pathlib
import subprocess
import sys
import tempfile
import unittest

import cv2
import numpy as np


class MediaPipeRuntime(unittest.TestCase):
    def test_blank_recording_never_creates_magenta_ink(self):
        with tempfile.TemporaryDirectory() as directory:
            source = pathlib.Path(directory) / "blank.mp4"
            output = pathlib.Path(directory) / "result.mp4"
            writer = cv2.VideoWriter(str(source), cv2.VideoWriter_fourcc(*"mp4v"),
                                     30, (320, 240))
            self.assertTrue(writer.isOpened())
            try:
                for _ in range(12):
                    writer.write(np.zeros((240, 320, 3), dtype=np.uint8))
            finally:
                writer.release()
            result = subprocess.run(
                [sys.executable, "-B", str(pathlib.Path(__file__).resolve().parents[1] / "main.py"),
                 "--video", str(source), "--out", str(output), "--no-display", "--max-frames", "12"],
                capture_output=True, text=True, timeout=45,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("Processed 12 frames", result.stdout)
            capture = cv2.VideoCapture(str(output))
            frames = 0
            try:
                self.assertTrue(capture.isOpened())
                while True:
                    ok, frame = capture.read()
                    if not ok:
                        break
                    # Tolerate video encoding artifacts; magenta paint requires
                    # strongly positive red and blue with comparatively low green.
                    blue, green, red = cv2.split(frame)
                    self.assertFalse(np.any((blue > 170) & (red > 170) & (green < 90)))
                    frames += 1
            finally:
                capture.release()
            self.assertEqual(frames, 12)


if __name__ == "__main__":
    unittest.main()
