"""Air Draw — explicit local camera/video source, or an offline gesture fixture."""
import argparse
import math
from pathlib import Path
from types import SimpleNamespace


class CaptureError(RuntimeError):
    pass


def fingers_up(hand_landmarks):
    # Original four-finger gesture rule; thumb is intentionally ignored.
    points = hand_landmarks.landmark
    if len(points) < 21:
        return [0, 0, 0, 0]
    return [int(points[tip].y < points[tip-2].y) for tip in (8, 12, 16, 20)]


class Canvas:
    def __init__(self):
        self.pixels = None

    def render(self, frame, hand, cv2, np):
        if frame is None or frame.size == 0:
            raise CaptureError("No valid frame received")
        if self.pixels is None or self.pixels.shape != frame.shape:
            self.pixels = np.zeros_like(frame)
        mode = "REST"
        if hand is not None:
            raised = fingers_up(hand)
            if sum(raised) == 4:
                self.pixels.fill(0)
                mode = "CLEAR"
            elif raised[0] == 1 and sum(raised) == 1:
                point = hand.landmark[8]
                if math.isfinite(point.x) and math.isfinite(point.y) and 0 <= point.x <= 1 and 0 <= point.y <= 1:
                    h, w = frame.shape[:2]
                    x = min(w-1, int(point.x*w))
                    y = min(h-1, int(point.y*h))
                    cv2.circle(frame, (x, y), 10, (255, 0, 255), -1)
                    cv2.circle(self.pixels, (x, y), 8, (255, 0, 255), -1)
                    mode = "DRAW"
        return cv2.add(frame, self.pixels), mode


def run_capture(cap, hands, *, cv2, np, draw_landmarks=None, camera=False,
                display=True, output=None, max_frames=None):
    """Run owned capture and hand tracker. Every acquired resource is closed."""
    writer = None
    canvas = Canvas()
    count = 0
    try:
        if not cap.isOpened():
            raise CaptureError("Could not open the selected camera/video")
        fps = cap.get(cv2.CAP_PROP_FPS)
        if not math.isfinite(fps) or fps <= 0:
            fps = 30.0
        expected = cap.get(cv2.CAP_PROP_FRAME_COUNT) if not camera else 0
        while max_frames is None or count < max_frames:
            ok, frame = cap.read()
            if not ok or frame is None or frame.size == 0:
                if count == 0 or camera:
                    raise CaptureError("Frame read failed; check device permission, cable, or source")
                if math.isfinite(expected) and expected > count + 1:
                    raise CaptureError(f"Video ended early after {count} of approximately {expected:.0f} frames")
                break
            frame = cv2.flip(frame, 1)
            results = hands.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            detected = results.multi_hand_landmarks or []
            hand = detected[0] if detected else None
            if hand is not None and draw_landmarks is not None:
                draw_landmarks(frame, hand)
            combined, mode = canvas.render(frame, hand, cv2, np)
            cv2.putText(combined, mode, (10, 25), cv2.FONT_HERSHEY_SIMPLEX, .6, (255, 255, 255), 2)
            if output is not None:
                if writer is None:
                    h, w = combined.shape[:2]
                    writer = cv2.VideoWriter(str(output), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w,h))
                    if not writer.isOpened():
                        raise CaptureError("Could not open output video writer")
                writer.write(combined)
            count += 1
            if display:
                cv2.imshow("Air Draw", combined)
                if cv2.waitKey(1) & 0xFF == ord("q"):
                    break
        return count
    finally:
        try:
            cap.release()
        finally:
            try:
                if writer is not None:
                    writer.release()
            finally:
                try:
                    hands.close()
                finally:
                    if display:
                        cv2.destroyAllWindows()


def fixture_hand(raised, x=.5, y=.5):
    """Synthetic landmark control fixture, not camera inference."""
    points = [SimpleNamespace(x=.5, y=.7) for _ in range(21)]
    for i, tip in enumerate((8,12,16,20)):
        points[tip-2].y = .8
        points[tip] = SimpleNamespace(x=x, y=(y if raised[i] else .9))
    return SimpleNamespace(landmark=points)


def demo(cv2, np, output=None):
    """Forty-five generated frames; explicitly bypass MediaPipe."""
    canvas = Canvas()
    writer = None
    modes = []
    try:
        if output:
            writer = cv2.VideoWriter(str(output), cv2.VideoWriter_fourcc(*"mp4v"),30,(320,240))
            if not writer.isOpened():
                raise CaptureError("Could not open demo output")
        for i in range(45):
            frame = np.zeros((240,320,3), dtype=np.uint8)
            hand = fixture_hand((1,0,0,0), x=.2+i*.025) if i < 24 else (fixture_hand((1,1,1,1)) if i==35 else None)
            result, mode = canvas.render(frame,hand,cv2,np)
            modes.append(mode)
            cv2.putText(result,"SYNTHETIC CONTROL ONLY",(8,24),cv2.FONT_HERSHEY_SIMPLEX,.45,(255,255,255),1)
            cv2.putText(result,mode,(8,50),cv2.FONT_HERSHEY_SIMPLEX,.5,(255,255,255),1)
            if writer is not None:
                writer.write(result)
        if modes.count("DRAW") != 24 or modes.count("CLEAR") != 1 or np.any(canvas.pixels):
            raise RuntimeError("synthetic control failed")
        return len(modes)
    finally:
        if writer is not None:
            writer.release()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--camera", type=int, help="authorized camera device index")
    source.add_argument("--video", type=Path, help="existing local video, no network URL")
    source.add_argument("--demo", action="store_true", help="synthetic gesture control only, no camera or ML")
    parser.add_argument("--out", type=Path, help="new local MP4 output")
    parser.add_argument("--no-display", action="store_true")
    parser.add_argument("--max-frames", type=int, help="stop after N actual input frames")
    args = parser.parse_args(argv)
    if args.camera is not None and args.camera < 0:
        parser.error("--camera must be nonnegative")
    if args.video is not None and not args.video.is_file():
        parser.error("--video must be an existing local file")
    if args.max_frames is not None and args.max_frames < 1:
        parser.error("--max-frames must be positive")
    if args.out is not None:
        if args.out.exists() or args.out.suffix.lower() != ".mp4":
            parser.error("--out must be a new MP4 file")
        args.out.parent.mkdir(parents=True,exist_ok=True)
    if not args.demo and args.no_display and args.out is None:
        parser.error("--no-display requires --out")
    try:
        import cv2
        import numpy as np
        if args.demo:
            count = demo(cv2,np,args.out)
            print(f"Synthetic control: {count} generated frames; MediaPipe not run")
            return 0
        import mediapipe as mp
        if not hasattr(mp, "solutions"):
            raise CaptureError("Install the pinned legacy MediaPipe version (requirements.txt)")
        # Create the model first; no camera access until the explicitly selected source succeeds.
        hands = mp.solutions.hands.Hands(max_num_hands=1,min_detection_confidence=.7,min_tracking_confidence=.7)
        try:
            cap = cv2.VideoCapture(args.camera if args.camera is not None else str(args.video))
        except Exception:
            hands.close()
            raise
        draw = lambda frame, hand: mp.solutions.drawing_utils.draw_landmarks(frame,hand,mp.solutions.hands.HAND_CONNECTIONS)
        count = run_capture(cap,hands,cv2=cv2,np=np,draw_landmarks=draw,camera=args.camera is not None,
                            display=not args.no_display,output=args.out,max_frames=args.max_frames)
        print(f"Processed {count} frames")
        return 0
    except (ImportError, CaptureError) as err:
        print(f"Air Draw: {err}", file=__import__("sys").stderr)
        return 2
    except Exception as err:
        print(f"Air Draw stopped: {err}", file=__import__("sys").stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
