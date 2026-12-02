# Phase 2 implementation tracker

## Backend and data — TESTED

- Created `backend/backendsrc/models/Verification.js`, the profile and verification controllers, their route modules, and `backendsrc/services/inference.js`.
- Modified `backend/server.js`, `backendsrc/app.js`, `controllers/authController.js`, `middleware/authMiddleware.js`, `models/User.js`, and backend package manifests. Preserved signup, login, hashing, roles, and MongoDB startup gating. Added verified JWTs, settings persistence, auth throttling, centralized operational error responses, bounded ML calls, cursor pagination, and user-scoped data.
- APIs executed: signup, login, create verification, list verifications, get verification details, verification summary, and profile update. The integration suite passed nine tests with no failures, including unauthorized and expired sessions, input validation, cross-account history isolation, unavailable and stalled inference, and MongoDB disconnection.

## Inference — TESTED

- Created `Backend/ML_training/service.py` and `requirements-serving.txt`. Modified one rule label in `red_flags.py` to accurately describe a messaging-app mention.
- Started the service using the original DistilBERT checkpoint, tokenizer, LightGBM model and calibration. A direct CPU scan of the payment example returned LIKELY FAKE with an estimated fraud probability of 0.924 in approximately 71 ms on a warm request. The browser and API tests also ran inference through Express. The service omits raw matched snippets before forwarding results.
- Model weights, calibration, training code and the decision logic were preserved. No retraining took place.

## Frontend — TESTED

- Created `Frontend/src/lib/utils.js` and `src/services/api.js`. Modified `src/App.jsx`, the dashboard shell components, auth form, the affected UI primitives, all existing page modules, `src/services/verificationData.js`, Vite configuration and the lockfile.
- Connected registration and both role options, login, logout, the home scan entry point, Check Posting, History, Dashboard, Analytics and Settings. Corrected a missing utility dependency and synchronized the lockfile. The existing page layouts and visual theme were retained.
- Clean dependency install, lint and production build passed. Chromium exercised the route guard, signup, login, real scan and display, saved result reopening, Dashboard, Analytics, Settings and logout against the running Express, Python and MongoDB services.

## Packaging and deployment — IMPLEMENTED

- Created root `README.md`, `PROGRESS.md`, `.gitignore`, `backend/.env.example` and `backend/tests/integration.test.js`. The README covers local and production setup, the API contract and how to reproduce the API tests.
- Local demonstration was tested in Linux with Node 24, Python 3.12 and MongoDB 7. Standard installs are documented for the target machine. A hosted deployment and the user’s Windows machine were outside the executed environment.
- Scope decisions: scan pasted posting text. Direct URL fetching, password recovery and a cross-restart “remember me” feature remain outside this delivery. Dashboard sensitivity filters the action list and preserves model thresholds.

## Windows release verification

- Restored the repository layout at `code/Backend/` and `code/Frontend/`, so the Python directory cannot collide with Express `backend/` on case-insensitive Windows filesystems.
- Added `WINDOWS_QUICKSTART.md` with PowerShell commands for MongoDB, secret generation, CPU inference, Express, and React. The frontend dev and preview proxy uses the IPv4 loopback address.
- Verified availability of the Windows x64 Python 3.12 wheels, including CPU Torch, and checked the lockfile for Windows native frontend packages. Native Windows execution was unavailable in the test environment.
