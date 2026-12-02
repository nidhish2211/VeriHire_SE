
"""Private inference service for the VeriHire ensemble."""
import hashlib
import hmac
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from threading import BoundedSemaphore

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from huggingface_hub import snapshot_download

from verihire import VeriHire, clean_text

log = logging.getLogger(__name__)
slots = BoundedSemaphore(1)

MODEL_FILES = [
    "distilbert_model/config.json",
    "distilbert_model/model.safetensors",
    "distilbert_model/tokenizer.json",
    "distilbert_model/tokenizer_config.json",
    "lgb_pipeline.joblib",
    "ensemble_calibration.joblib",
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    token = os.environ.get("ML_SERVICE_TOKEN")
    hf_token = os.environ.get("HF_TOKEN")

    if not token:
        raise RuntimeError("ML_SERVICE_TOKEN is required.")

    if not hf_token:
        raise RuntimeError("HF_TOKEN is required.")

    repo_id = os.environ.get(
        "HF_REPO_ID",
        "denim13/verihire-models"
    )

    base = Path(
        os.environ.get(
            "VERIHIRE_MODEL_DIR",
            str(Path(__file__).resolve().parent / "models")
        )
    )

    base.mkdir(parents=True, exist_ok=True)

    log.info("Downloading VeriHire model artifacts...")

    try:
        snapshot_download(
            repo_id=repo_id,
            repo_type="model",
            token=hf_token,
            local_dir=str(base),
            allow_patterns=MODEL_FILES,
        )
    except Exception as error:
        log.exception("Model download failed")
        raise RuntimeError(
            "Unable to download private VeriHire model artifacts."
        ) from error

    # Verify all required files exist.
    for name in MODEL_FILES:
        if not (base / name).is_file():
            raise RuntimeError(f"Missing model artifact: {name}")

    log.info("All model artifacts downloaded successfully.")

    # Generate a version fingerprint.
    digest = hashlib.sha256()

    for name in MODEL_FILES:
        with (base / name).open("rb") as artifact:
            digest.update(
                hashlib.file_digest(artifact, "sha256").digest()
            )

    for name in ("verihire.py", "red_flags.py"):
        source = Path(__file__).with_name(name)
        digest.update(hashlib.sha256(source.read_bytes()).digest())

    # Load the original trained ensemble.
    log.info("Loading VeriHire ensemble...")

    app.state.model = VeriHire.load(base)
    app.state.version = digest.hexdigest()
    app.state.token = ("Bearer " + token).encode()

    log.info("VeriHire model loaded successfully.")

    yield

    log.info("Shutting down VeriHire inference service.")


app = FastAPI(
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


class Posting(BaseModel):
    text: str = Field(min_length=1, max_length=20500)


@app.get("/health")
def health():
    if not hasattr(app.state, "model"):
        raise HTTPException(503, "Model not ready")

    return {
        "status": "healthy",
        "modelVersion": app.state.version,
    }


@app.post("/analyze")
def analyze(
    posting: Posting,
    authorization: str = Header(default="")
):
    if not hmac.compare_digest(
        authorization.encode(),
        app.state.token
    ):
        raise HTTPException(401, "Unauthorized")

    if not clean_text(posting.text):
        raise HTTPException(422, "Posting text is empty")

    if not slots.acquire(blocking=False):
        raise HTTPException(503, "Inference is busy")

    try:
        result = app.state.model.analyze(posting.text)

        for flag in result["flags"]:
            flag.pop("match", None)

        return {
            **result,
            "modelVersion": app.state.version,
        }

    except Exception as error:
        log.error(
            "Inference failed: %s",
            type(error).__name__
        )
        raise HTTPException(
            500,
            "Inference failed"
        ) from error

    finally:
        slots.release()
