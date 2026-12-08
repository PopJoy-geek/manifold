# Local hand model

`hand_landmarker.task` was downloaded on 2026-12-04 from the model linked by the [MediaPipe Hand Landmarker documentation](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker?tab=Web):

- [Upstream model card and license information](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full)
- [Download used](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full/resolve/main/hand_landmarker.task)
- SHA-256: `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`
- Contents: `hand_detector.tflite`, `hand_landmarks_detector.tflite`.

The checked-in file and checksum pin the actual bytes; the upstream `main` URL may change. `predev` and `prebuild` verify the checksum. Keep this file when copying the project. No model is downloaded at runtime.

MediaPipe JavaScript and WASM come from the lockfile-resolved `@mediapipe/tasks-vision` npm package (currently 1.2.3, Apache-2.0). The preparation script copies its WASM assets to the ignored `public/vendor/mediapipe/` directory. Vite includes both the model and WASM assets in `dist/`.
