# VeriHire on Windows

Use **64-bit Windows**, **Node.js 24**, **Python 3.12 x64**, and **MongoDB Community Server**. Install the Microsoft Visual C++ x64 Redistributable if native DLLs fail to load. Extract the ZIP to a fresh folder and open its `VeriHire` directory in PowerShell. The commands below assume each terminal starts in that directory.

The three service directories are `backend` (Express), `code\Frontend` (React), and `code\Backend\ML_training` (Python). Keep that layout when moving the project.

## 1. Start MongoDB

If MongoDB was installed as a Windows service, check it with `Get-Service -Name MongoDB`. If it is stopped, run `Start-Service -Name MongoDB` in an elevated PowerShell. If your installer used a different service name, use that name.

For a manual instance instead, open a dedicated terminal. Adjust the executable path for your installed MongoDB version.

```powershell
$mongo = "$env:ProgramFiles\MongoDB\Server\8.0\bin\mongod.exe"
$db = Join-Path $env:LOCALAPPDATA 'VeriHire\mongo-data'
New-Item -ItemType Directory -Force -Path $db | Out-Null
& $mongo --dbpath $db --bind_ip 127.0.0.1 --port 27017
```

Use one MongoDB instance on port 27017. Check reachability with `Test-NetConnection 127.0.0.1 -Port 27017`.

## 2. Configure the demo once

In the extracted project root, run the following. It preserves an existing `backend\.env`.

```powershell
node.exe --version
npm.cmd --version
py -3.12 -c "import struct; assert struct.calcsize('P') == 8; print('Python x64 ready')"

if (-not (Test-Path .\backend\.env)) {
    $jwt = node.exe -p "require('node:crypto').randomBytes(32).toString('hex')"
    if ($LASTEXITCODE -ne 0 -or $jwt -notmatch '^[a-f0-9]{64}$') { throw 'Could not generate JWT secret.' }
    $ml = node.exe -p "require('node:crypto').randomBytes(32).toString('hex')"
    if ($LASTEXITCODE -ne 0 -or $ml -notmatch '^[a-f0-9]{64}$') { throw 'Could not generate ML token.' }
    (Get-Content .\backend\.env.example) |
        ForEach-Object { $_ -replace '^JWT_SECRET=$', "JWT_SECRET=$jwt" -replace '^ML_SERVICE_TOKEN=$', "ML_SERVICE_TOKEN=$ml" } |
        Set-Content -Encoding ascii .\backend\.env
}
```

Defaults are MongoDB at `127.0.0.1:27017`, Express at port 3000, Python at `127.0.0.1:8000`, and React at `localhost:5173`. If you already have a `.env`, check `MONGO_URI`, `JWT_SECRET`, `ML_SERVICE_TOKEN`, and `ML_SERVICE_URL` against `.env.example`. Keep the two secrets private.

## 3. Start Python inference

In a new terminal from the project root. This uses the virtual environment executable directly, so PowerShell script activation is unnecessary.

```powershell
$env:ML_SERVICE_TOKEN = node.exe --env-file=.\backend\.env -p "process.env.ML_SERVICE_TOKEN || ''"
if ($LASTEXITCODE -ne 0 -or -not $env:ML_SERVICE_TOKEN) { throw 'ML_SERVICE_TOKEN is missing from backend\.env.' }
$env:HF_HUB_OFFLINE = '1'
$env:OMP_NUM_THREADS = '2'
Set-Location .\code\Backend\ML_training
py -3.12 -m venv .venv
$python = '.\.venv\Scripts\python.exe'
& $python -m pip install --index-url https://download.pytorch.org/whl/cpu torch==2.15.0
if ($LASTEXITCODE -ne 0) { throw 'CPU Torch install failed.' }
& $python -m pip install -r requirements-serving.txt
if ($LASTEXITCODE -ne 0) { throw 'Python dependencies failed to install.' }
& $python -m uvicorn service:app --host 127.0.0.1 --port 8000
```

Wait for **Application startup complete**. The bundle includes `distilbert_model\model.safetensors`, the tokenizer and config files, `lgb_pipeline.joblib`, and `ensemble_calibration.joblib`. Package installation needs internet access. Inference uses the bundled files.

## 4. Start Express and React

Express terminal, from the project root:

```powershell
Set-Location .\backend
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Backend dependencies failed to install.' }
npm.cmd start
```

Wait for **MongoDB connected successfully** and **VeriHire backend running on port 3000**.

React terminal, from the project root:

```powershell
Set-Location .\code\Frontend
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'Frontend dependencies failed to install.' }
npm.cmd run dev -- --strictPort
```

Open [http://localhost:5173](http://localhost:5173). Using `npm.cmd` avoids the PowerShell execution-policy restriction on `npm.ps1`. On later runs, skip dependency installation if the dependencies are already installed and the lockfiles are unchanged.

## Demo check

Register, sign in, then paste **Pay Rs 999 registration fee via UPI before joining. Contact us on Telegram.** on Check Posting. The supplied pipeline should return **LIKELY FAKE** and display payment-related signals. Open History and click the saved result. Dashboard should reflect the new check. A URL alone is rejected because the model requires posting text.

If a port is occupied, stop or reuse the intended local service before restarting. If Express can log in but scans fail, check the Python terminal for startup errors and verify that both services use the same private ML token.
