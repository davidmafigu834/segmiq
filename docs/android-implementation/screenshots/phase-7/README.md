# Phase 7 emulator screenshots

Captured on SolarCare_API_30, Android 11 (API 30), by `Phase7CaptureTest` on 31 October 2026. These are emulator framebuffer or Compose captures, not generated mockups.

| File | What it shows |
| --- | --- |
| p7-01-dialer.png | Live keypad. The call button stays disabled until a number is entered. SegmiQ does not place the call. |
| p7-02-contact-picker.png | The Android system contact picker after "Choose a contact". The emulator list was empty, so no contact was selected. |
| p7-03-call-review.png | Manual outcome choices. Duration and answered status are not filled in. |
| p7-04-notifications.png | Local-reminder settings. Push is described as unavailable. API 30 does not show the Android 13 permission prompt. |
| p7-05-calendar-demo.png | Existing fictional calendar preview. Not a signed-in production calendar. |
| p7-06-copilot-demo.png | Existing fictional Copilot preview. Live Copilot still loads server work items and was not signed in on this emulator. |
| p7-07-recorder-ready.png | Microphone permission granted, capture not started, no waveform. |
| p7-08-recorder-recording.png | `MediaRecorder` was in the recording state. The line is the emulator noise floor, not a drawn speech animation. |
| p7-09-recorder-paused.png | Paused after about one second. The timer stopped advancing for the shot. |
| p7-10-recorder-saved.png | Stop-and-save returned to Ready and offered the saved recording. |
| p7-11-recording-library.png | The saved M4A, scoped to the test account, with upload and transcript marked unavailable. |
| p7-12-recording-playback.png | `MediaPlayer` started on that file. The pause control is showing because playback had started. |
| p7-13-real-estate-home-synthetic.png | Real Estate home layout with a synthetic fixture. Not a production session. |

No physical device was attached.
