# VeriHire

VeriHire checks pasted job-posting and offer text using the supplied DistilBERT and LightGBM ensemble, ensemble calibration and text rules. Users can save and revisit their own results. The dashboard and analytics summarize their saved scans.

## Local demonstration

For the demo on Windows, use [WINDOWS_QUICKSTART.md](WINDOWS_QUICKSTART.md). It provides separate PowerShell commands for all four processes.

Use Node.js 24, Python 3.12 and a running local MongoDB instance. Run the commands from the extracted project root. The bundle contains the model export. The same commands work in PowerShell and POSIX shells unless indicated.

1. Copy `backend/.env.example` to `backend/.env`. Set the MongoDB connection string. Populate `JWT_SECRET` and `ML_SERVICE_TOKEN` with two independent random strings. Generate each locally with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep these values private.
2. In a terminal for Python, change to `code/Backend/ML_training`. Create a virtual environment with `python -m venv .venv` and activate it (`source .venv/bin/activate` on POSIX or `.venv\Scripts\Activate.ps1` in PowerShell). On CPU-only Linux or Windows, install the CPU wheel first:

   ```sh
   python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.15.0
   python -m pip install -r requirements-serving.txt
   ```

   On other supported platforms install directly from `requirements-serving.txt`. The original `requirements.txt` belongs to the training notebook. Export `ML_SERVICE_TOKEN` in this terminal with the same value as Express. Use `export ML_SERVICE_TOKEN='...'` on POSIX or `$env:ML_SERVICE_TOKEN = '...'` in PowerShell. Start the private service:

   ```sh
   python -m uvicorn service:app --host 127.0.0.1 --port 8000
   ```

   Wait for “Application startup complete.” The service hashes the artifacts for result versioning and loads the model once when it starts. Optionally set `VERIHIRE_MODEL_DIR` to another trusted directory containing the same export. Set `OMP_NUM_THREADS=2` and `OPENBLAS_NUM_THREADS=2` if CPU thread contention is a problem.

3. In a terminal from `backend/`, run `npm ci` and `npm start`.
4. From `code/Frontend/`, run `npm ci` and `npm run dev`. Open [http://localhost:5173](http://localhost:5173). Vite proxies requests to Express on port 3000. If Express uses a different port, set `VITE_API_URL` in the frontend environment and include the frontend origin in the Express origin list.
5. Create an account, sign in and paste a posting on **Check Posting**. For the demo, a text sample such as “Pay Rs 999 registration fee via UPI before joining. Contact us on Telegram.” exercises the payment and messaging rules and the real model. Open History to reopen the result, then view Dashboard and Analytics.

Raw posting text and raw matched snippets are not stored in MongoDB. Optional display title and company, the verdict, estimated fraud probability, model band, rule labels and artifact version are stored. The dashboard sensitivity preference controls which results appear under Action Required. It does not change predictions. Posting URLs alone are rejected because the classifier consumes posting text. The demo covers pasted text. Password recovery and browser-session persistence across restarts are outside the implemented flow.

## HTTP API

The API consumes and returns JSON. Private requests use `Authorization: Bearer <token>`. A failed request returns a `message` field.

| Method and route | Request | Result |
| --- | --- | --- |
| `POST /api/auth/signup` | `name`, `email`, `password` and optional `role` of `candidate` or `recruiter` | `201 { user, message }`, `400` invalid, `409` duplicate |
| `POST /api/auth/login` | `email`, `password` | `200 { user, token, message }`, `400` invalid, `401` credentials |
| `POST /api/verifications` | Required `text` up to 20,000 characters, optional `title` and `company` up to 160 each | `201 { verification }`, `400` invalid, `503` unavailable inference/database, `504` inference timeout |
| `GET /api/verifications` | Optional `limit` (1–100, defaults to 25) and previous page’s `before` cursor | `200 { items, nextCursor }`, `400` invalid pagination, `404` unavailable cursor |
| `GET /api/verifications/summary` | No body | `200 { counts, recent, actionItems, activity, signals }` for the signed-in user. Activity is grouped by UTC day. |
| `GET /api/verifications/:id` | Saved result ID | `200 { verification }` or `404` |
| `PATCH /api/profile` | `name` up to 120 characters and `sensitivity` of `high`, `medium` or `low` | `200 { user }` or `400` |

All private routes return `401` for missing, invalid or expired credentials. The inference service exposes `POST /analyze` for Express with a separate service token. It should remain on a private interface. The verification response contains `_id`, optional display metadata, `verdict`, `model_band`, `fake_probability`, `words`, `flags`, `modelVersion` and `createdAt`.

## Automated checks

Run `npm run lint` and `npm run build` from `code/Frontend/`. Run `npm test` from `backend/` with Python inference running and `TEST_MONGO_URI`, `JWT_SECRET`, `ML_SERVICE_TOKEN` and optionally `ML_SERVICE_URL` exported. Use a disposable MongoDB instance. The integration suite creates a uniquely named database per run and leaves it in place for inspection. The suite exercises registration, both roles, login, expired tokens, validation, genuine inference, persistence, cursor paging, ownership, summaries, preferences, unavailable and timed-out inference, and a disconnected database.

## Deployment

Build the frontend with `npm ci` and `npm run build` and serve `code/Frontend/dist` over HTTPS with SPA fallback to `index.html`. Prefer a same-origin reverse proxy for `/api`, or set `VITE_API_URL` before building and allow that frontend in `FRONTEND_ORIGINS`. Run Express and Python as separate processes, with MongoDB on a restricted network. If Express is reachable only through a trusted reverse proxy, configure `TRUST_PROXY_HOPS` to the fixed trusted hop count and ensure the proxy manages forwarding headers. Keep the private model token, signing secret and database credentials in deployment secrets. Deploy the model export through private artifact storage and use only trusted joblib files. Benchmark the target host before adding inference workers, since each worker loads its own model copy.
