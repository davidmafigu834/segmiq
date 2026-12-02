# Phase 7 native capability matrix

Evidence is from the Android 11 emulator `SolarCare_API_30` and the debug unit tests on 31 October 2026. No physical handset was attached.

| Feature | UI Complete | Native Functional | Backend Connected | Emulator Tested | Physical Device Tested | Remaining Blocker |
| --- | --- | --- | --- | --- | --- | --- |
| Meeting recorder (AAC/M4A, pause, resume, stop, discard) | Yes | Yes, MediaRecorder in a microphone foreground service | No upload API | Yes, recording and paused states captured while the recorder was running | No | Physical microphone, headset, and interruption check |
| Recording library, notes, rename, delete | Yes | Yes, app-private file plus SQLite | No | Yes, saved row shown | No | None for local use |
| Playback and seek | Yes | Yes, MediaPlayer on the saved file | No | Yes, playback control shown | No | Physical speaker and seek scrub |
| Customer or property link | Yes, optional fields and inquiry hand-off | Stored on the local row only | No server recording record | Not exercised against a signed-in inquiry | No | Authorised association must stay local until an upload contract exists |
| Upload | Honest "unavailable" state | Not implemented | No | Copy verified on the library card | No | Authenticated media endpoint, size limit, idempotency, retention |
| Transcription and Copilot meeting insights | Honest empty state | Not implemented | No | Copy verified on the detail screen | No | Authorised transcription job. No external service is called |
| Dialer | Yes | ACTION_DIAL only | CRM lookup uses the existing contact lookup when a number is entered | Keypad captured. No number was dialled | No | None for opening the system dialer |
| Phone matching | Display and comparison | libphonenumber. `0771234501` matches `+263771234501` in ZW. Short suffixes do not match | Lookup sends the formatted number to the existing endpoint | Unit tests. Emulator did not run a lookup | No | Organisation country must be a known region or a full international number |
| Contact picker | Button on the dialer | System `ACTION_PICK`. The address book is not uploaded | No | Picker activity opened. Its list was empty | No | Confirm a selected contact returns the number on a device with contacts |
| Call review | Yes | Manual outcome. A note is saved only when lookup already returned a lead id | Uses existing internal-note API when a lead is linked | Review form captured. Save was not submitted | No | The system dialer still returns no duration or answered status |
| Notification channels and local reminder | Yes | One inexact alarm from loaded tasks, replaced when tasks reload | No push | Settings screen captured on API 30 | No | Android 13 permission prompt was not on this emulator. Delivery time is not exact |
| FCM device registration | Settings say it is absent | Not implemented | No device-token API | Not claimed | No | Authenticated register and revoke endpoints. No server key in the app |
| Notification deep link | Activity accepts a lead extra only when the account stamp matches | Yes for a local reminder | No push payload | Not tapped on the emulator | No | Confirm a reminder tap after account switch opens nothing confidential |
| Sales Copilot | Existing server screen, plus entry points from inquiry, lead, property, buyer, viewing, and recording | Same Copilot actions as before | Yes, existing task and Copilot APIs | Fictional demo captured. Live screen was not signed in | No | Do not create a second model. Transcript insights have no API |
| Sign-out isolation | Sign-out copy names local recordings | Callback deletes that user's rows and files and cancels the reminder | Session logout unchanged | Unit test asserts the signed-in user and organisation are released | No | Confirm file deletion on a device that has a real recording |
| Real Estate workflows | Unchanged Phase 6 gates | Unchanged | Unchanged for accepted reads | Synthetic home captured, not a production login | No | None added in this phase |
