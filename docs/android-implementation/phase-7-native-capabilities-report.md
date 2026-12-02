# Phase 7 — native capabilities

Date: 31 October 2026. Application: SegmiQ Sales, `com.segmiq.sales`, minSdk 26, targetSdk 36. Host remains `https://www.segmiq.com`. Phase 6 Real Estate release gates were not changed. Solar work was not started.

## Recorder

The signed-in meeting recorder uses `MediaRecorder` with AAC in an MPEG-4 file (`.m4a`). It is not a SIM call recorder. Capture starts only after the salesperson checks the consent line and taps the microphone button. That tap starts `MeetingRecordingService` as a microphone foreground service with an ongoing notification that does not include the customer name.

The service state is Ready, Recording, Paused, Stopping, or Error. The screen reads that state. A failed start deletes the empty file and is not marked saved. Pause and resume use the platform recorder. Audio focus loss pauses the recording and does not resume it by itself. Process death leaves a marker file; the next library open keeps a non-empty partial file as an interrupted meeting with an unconfirmed duration, rather than as a clean save.

On the Android 11 emulator the test granted `RECORD_AUDIO`, started the service, observed the Recording state, paused it at about one second, stopped and saved, and played the file with `MediaPlayer`. The waveform during recording is `getMaxAmplitude()`. On this emulator that was only a noise floor, drawn as a low line. It was not a simulated speech animation. The Ready screen draws no waveform.

Screenshots: `screenshots/phase-7/p7-07` through `p7-12`.

## Storage and retention

Audio files live under the app's private `filesDir`, in `recordings/{organisation}/{user}`. Metadata is in `meeting_recordings.db` (SQLite), not a single DataStore document. Each row stores id, file name, created time, duration, notes, optional customer and property labels, and the owner user and organisation. List, read, update, and delete all require that owner pair.

Upload state and transcription state are stored as `not_available`. Sign-out and session end call the local-release callback for the signed-in user and organisation, which stops the service, deletes that owner's rows and files, and cancels the local reminder. Deleting a local file does not delete a server copy, because this build does not upload one. Backup rules already exclude files, databases, and shared preferences, and `allowBackup` is false.

## Upload and transcription

No verified meeting-upload, media-storage, or transcription route was found in the app's API client, and none was added. The library says "Upload unavailable" and "Transcript unavailable". The detail screen says no transcript is invented. Sales Copilot is not given a generated transcript. WorkManager is not used.

A future contract would need an authenticated upload with organisation scope, a stable recording id, a size limit, MIME check, progress, retry, and a rule that a local delete does not imply server deletion. Transcription would be a separate authorised job. Nothing in this build calls an external transcription host.

## Dialer and contacts

The live dialer still opens the system phone app with `ACTION_DIAL`. SegmiQ does not claim the call, its duration, or whether it was answered. The keypad is the existing on-screen pad, so the software keyboard does not cover it. `libphonenumber` compares numbers. For Zimbabwe, `0771234501` and `+263771234501` are the same subscriber. A short suffix is not a match. An unknown organisation country does not guess a national plan. The original typed number is what gets dialled.

"Choose a contact" launches the system contact picker for one phone number. The app manifest does not request read or write access to the whole address book, and nothing uploads the directory. On the emulator the picker opened with an empty list, so selection was not completed.

After the call button, Call Review asks the salesperson to choose Reached them, No answer, Left a message, or Wrong number, and to write notes. If contact lookup has already returned a lead, Save writes an internal note through the existing lead-note API. Otherwise the outcome stays on the screen and is not uploaded. Lookup uses the existing `GET /api/contacts/lookup` when a number has at least seven digits.

Screenshots: `p7-01` to `p7-03`.

## Notifications

There is no Firebase project file and no device-token API in this client. Push is not implemented and no server key was added.

The app creates two channels: meeting recording, and sales reminders. From API 33 the reminders screen can request `POST_NOTIFICATIONS`. This emulator is API 30, so that prompt does not appear and the screen reports that local reminders are allowed. When Tasks has loaded and notification permission is already granted, the app schedules one inexact alarm for the next future task and replaces any previous alarm. The receiver posts the reminder only if the current account stamp matches the user and organisation stored when the alarm was set. Tapping it opens the lead only after `MainActivity` checks that same stamp. Android may deliver the alarm later than the task time.

## Sales Copilot

The live Copilot screen is still the existing server work-item list. Approve, complete, snooze, and dismiss still go through the existing policy. Inquiry, lead, property, buyer, viewing, and recording detail can open that screen. They do not create a recommendation. The recording detail does not send audio to Copilot.

The emulator was not signed in, so the Copilot and calendar shots are the existing fictional previews (`p7-05`, `p7-06`). The Real Estate home shot (`p7-13`) uses a synthetic fixture, not production data.

## Security

New permissions: `RECORD_AUDIO`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `POST_NOTIFICATIONS`. Not added: `CALL_PHONE`, call log, phone state, or broad contacts access. The microphone starts from the record button. Audio contents and tokens are not logged. Phase 6 `EstateAccess` is unchanged. The local demo still does not open the microphone. Its dialer match no longer uses a digit suffix.

## Tests

`testDebugUnitTest` completed successfully, including:

- Zimbabwe and international phone comparison, and rejection of a short suffix.
- Recorder start, pause, resume, stop, empty-storage failure, capture failure, and a stopped recorder staying inactive.
- Sign-out releases the signed-in user and organisation to the local-data callback.

`Phase7CaptureTest` completed 1 of 1 on SolarCare_API_30, Android 11, with the recording screenshots taken while `MediaRecorder` was running or after it had saved a file.

`packageDebug` produced the debug APK as part of that connected run. `lintDebug` completed successfully. Release signing was not changed and nothing was published.

## Physical device checklist

No handset was connected. Still to confirm on a device:

- Speech moves the waveform, and a headset or Bluetooth route still records.
- An incoming call pauses the recording and the partial file can be saved.
- The ongoing notification returns to the recorder, and locking the screen does not drop a recording that can be finalised.
- The system contact picker returns the chosen number, and lookup matches a real SegmiQ customer without uploading other contacts.
- `ACTION_DIAL` opens the phone app and Call Review does not invent a duration.
- A local reminder arrives, and after switching accounts the old reminder does not open the previous customer's record.
- Android 13 or newer shows the notification permission prompt before a reminder is posted.

## Release blockers

- Meeting upload, transcription, and transcript-based Copilot insights have no backend contract.
- Push messaging has no device registration or revoke contract.
- Physical-device checks above are outstanding.
- Local reminders are inexact.
