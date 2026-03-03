import cv2
import mediapipe as mp
import numpy as np

mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils

hands = mp_hands.Hands(
    max_num_hands=1,
    min_detection_confidence=0.7,
    min_tracking_confidence=0.7
)

cap = cv2.VideoCapture(0)

canvas = None

def fingers_up(hand_landmarks):
    tips = [8, 12, 16, 20]  # Index, middle, ring, pinky
    fingers = []

    for tip in tips:
        if hand_landmarks.landmark[tip].y < hand_landmarks.landmark[tip - 2].y:
            fingers.append(1)
        else:
            fingers.append(0)

    return fingers

while True:
    ret, frame = cap.read()
    frame = cv2.flip(frame, 1)

    if canvas is None:
        canvas = np.zeros_like(frame)

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    results = hands.process(rgb)

    if results.multi_hand_landmarks:
        for handLms in results.multi_hand_landmarks:
            mp_draw.draw_landmarks(frame, handLms, mp_hands.HAND_CONNECTIONS)

            lm_list = []
            for id, lm in enumerate(handLms.landmark):
                h, w, c = frame.shape
                lm_list.append((int(lm.x * w), int(lm.y * h)))

            fingers = fingers_up(handLms)

            # Draw mode → only index finger up
            if fingers[0] == 1 and sum(fingers) == 1:
                x, y = lm_list[8]
                cv2.circle(frame, (x, y), 10, (255, 0, 255), -1)

                cv2.circle(canvas, (x, y), 8, (255, 0, 255), -1)

            # Clear canvas → all fingers up
            if sum(fingers) == 4:
                canvas = np.zeros_like(frame)

    combined = cv2.add(frame, canvas)
    cv2.imshow("Air Draw", combined)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

cap.release()
cv2.destroyAllWindows()