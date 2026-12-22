import importlib.util
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
import cv2
import numpy as np

spec=importlib.util.spec_from_file_location("air_draw",Path(__file__).resolve().parents[1]/"main.py")
air=importlib.util.module_from_spec(spec)
spec.loader.exec_module(air)


class Cap:
    def __init__(self, frames, opened=True, expected=0):
        self.frames=iter(frames); self.opened=opened; self.expected=expected; self.closed=0
    def isOpened(self): return self.opened
    def get(self,key): return 30 if key==cv2.CAP_PROP_FPS else self.expected
    def read(self): return next(self.frames,(False,None))
    def release(self): self.closed+=1


class Hands:
    def __init__(self, hand=None, error=None):
        self.hand=hand; self.error=error; self.closed=0; self.calls=0
    def process(self, frame):
        self.calls+=1
        if self.error: raise self.error
        return SimpleNamespace(multi_hand_landmarks=[self.hand] if self.hand else None)
    def close(self): self.closed+=1


def black(): return np.zeros((96,128,3),dtype=np.uint8)


class AirDrawTests(unittest.TestCase):
    def test_all_16_gestures(self):
        from itertools import product
        for g in product((0,1),repeat=4):
            c=air.Canvas(); c.render(black(),air.fixture_hand((1,0,0,0)),cv2,np)
            before=c.pixels.copy()
            _,mode=c.render(black(),air.fixture_hand(g,x=.8),cv2,np)
            expected="DRAW" if g==(1,0,0,0) else "CLEAR" if g==(1,1,1,1) else "REST"
            self.assertEqual(mode,expected)
            if expected=="DRAW": self.assertGreater(np.count_nonzero(c.pixels),np.count_nonzero(before))
            elif expected=="CLEAR": self.assertFalse(np.any(c.pixels))
            else: np.testing.assert_array_equal(c.pixels,before)

    def test_camera_unopened_empty_and_disconnect(self):
        for cap in (Cap([],opened=False),Cap([(False,None)]),Cap([(True,black()),(False,None)])):
            hands=Hands()
            with self.assertRaises(air.CaptureError):
                air.run_capture(cap,hands,cv2=cv2,np=np,camera=True,display=False)
            self.assertEqual((cap.closed,hands.closed),(1,1))

    def test_video_early_eof_and_normal_eof(self):
        cap=Cap([(True,black())],expected=8); hands=Hands()
        with self.assertRaises(air.CaptureError):
            air.run_capture(cap,hands,cv2=cv2,np=np,display=False)
        self.assertEqual((cap.closed,hands.closed),(1,1))
        cap=Cap([(True,black()),(True,black())]); hands=Hands()
        self.assertEqual(air.run_capture(cap,hands,cv2=cv2,np=np,display=False),2)
        self.assertEqual((cap.closed,hands.closed),(1,1))

    def test_model_exception_cleanup_and_frame_cap(self):
        cap=Cap([(True,black())]);h=Hands(error=RuntimeError("fixture error"))
        with self.assertRaises(RuntimeError):
            air.run_capture(cap,h,cv2=cv2,np=np,display=False)
        self.assertEqual((cap.closed,h.closed),(1,1))
        cap=Cap([(True,black())]*3);h=Hands()
        self.assertEqual(air.run_capture(cap,h,cv2=cv2,np=np,display=False,max_frames=2),2)
        self.assertEqual(h.calls,2)

    def test_demo_cli_generates_actual_readable_mp4(self):
        with tempfile.TemporaryDirectory() as temp:
            output=Path(temp)/"demo.mp4"
            self.assertEqual(air.main(["--demo","--out",str(output)]),0)
            cap=cv2.VideoCapture(str(output))
            try:
                count=0
                while cap.read()[0]: count+=1
                self.assertEqual(count,45)
            finally: cap.release()

    def test_local_recorded_input_with_fixture_model(self):
        with tempfile.TemporaryDirectory() as temp:
            src=Path(temp)/"input.mp4"; dst=Path(temp)/"out.mp4"
            w=cv2.VideoWriter(str(src),cv2.VideoWriter_fourcc(*"mp4v"),30,(128,96))
            self.assertTrue(w.isOpened())
            for _ in range(6): w.write(black())
            w.release()
            h=Hands(air.fixture_hand((1,0,0,0)))
            self.assertEqual(air.run_capture(cv2.VideoCapture(str(src)),h,cv2=cv2,np=np,display=False,output=dst),6)
            self.assertEqual(h.closed,1)
            rd=cv2.VideoCapture(str(dst));ok,frame=rd.read();rd.release()
            self.assertTrue(ok)
            self.assertGreater(np.count_nonzero((frame[:,:,0]>100)&(frame[:,:,2]>100)&(frame[:,:,1]<90)),0)


if __name__=="__main__": unittest.main()
