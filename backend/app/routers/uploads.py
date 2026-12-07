from datetime import datetime, timedelta, timezone
from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.models import ClaimProof, PaymentProof, RelayAgreement, User
from deps import get_current_user

router = APIRouter()

UPLOAD_ROOT = Path(__file__).resolve().parent.parent.parent / "storage_private"
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 Mo

PENDING_UPLOADS: dict[str, dict] = {}


class PresignRequest(BaseModel):
    filename: str
    content_type: str
    size_bytes: int
    purpose: str = "general"


class PresignResponse(BaseModel):
    upload_id: str
    object_key: str
    upload_url: str
    expires_at: datetime
    max_size_bytes: int


class CompleteUploadRequest(BaseModel):
    target_type: str | None = None  # "claim_proof" | "payment_proof" | "relay_agreement"
    target_id: uuid.UUID | None = None


@router.post("/presign", response_model=PresignResponse)
def presign_upload(
    payload: PresignRequest,
    current_user: User = Depends(get_current_user),
) -> PresignResponse:
    """Genere une autorisation temporaire de televersement prive."""
    if payload.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Type MIME non autorise",
        )
    if payload.size_bytes <= 0 or payload.size_bytes > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Taille de fichier invalide (max 5 Mo)",
        )

    ext = Path(payload.filename).suffix.lower() or ".bin"
    upload_id = str(uuid.uuid4())
    safe_purpose = "".join(c for c in payload.purpose if c.isalnum() or c in ("_", "-")) or "general"
    object_key = f"{safe_purpose}/{current_user.id}/{upload_id}{ext}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

    PENDING_UPLOADS[upload_id] = {
        "user_id": current_user.id,
        "object_key": object_key,
        "content_type": payload.content_type,
        "expires_at": expires_at,
        "uploaded": False,
    }

    return PresignResponse(
        upload_id=upload_id,
        object_key=object_key,
        upload_url=f"/api/uploads/{upload_id}/file",
        expires_at=expires_at,
        max_size_bytes=MAX_UPLOAD_BYTES,
    )


@router.put("/{upload_id}/file")
async def upload_binary_file(
    upload_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Recoit le binaire en stockage prive apres presign."""
    meta = PENDING_UPLOADS.get(upload_id)
    if not meta or meta["user_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Autorisation d'upload introuvable",
        )
    if datetime.now(timezone.utc) > meta["expires_at"]:
        PENDING_UPLOADS.pop(upload_id, None)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Autorisation d'upload expiree",
        )
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Type MIME non autorise",
        )

    content = await file.read()
    if len(content) == 0 or len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Taille du fichier invalide",
        )

    target_path = UPLOAD_ROOT / meta["object_key"]
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(content)
    meta["uploaded"] = True

    return {
        "upload_id": upload_id,
        "object_key": meta["object_key"],
        "status": "uploaded",
    }


@router.post("/{upload_id}/complete")
def complete_upload(
    upload_id: str,
    payload: CompleteUploadRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Confirme la fin du televersement et rattache eventuellement la cle a une entite."""
    meta = PENDING_UPLOADS.get(upload_id)
    if not meta or meta["user_id"] != current_user.id or not meta.get("uploaded"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Fichier non televerse ou deja valide",
        )

    if payload.target_type == "claim_proof" and payload.target_id:
        proof = db.get(ClaimProof, payload.target_id)
        if proof is None:
            raise HTTPException(status_code=404, detail="Justificatif introuvable")
        proof.file_key = meta["object_key"]
        db.commit()
    elif payload.target_type == "payment_proof" and payload.target_id:
        p_proof = db.get(PaymentProof, payload.target_id)
        if p_proof is None:
            raise HTTPException(status_code=404, detail="Justificatif paiement introuvable")
        p_proof.file_key = meta["object_key"]
        db.commit()
    elif payload.target_type == "relay_agreement" and payload.target_id:
        ag = db.get(RelayAgreement, payload.target_id)
        if ag is None:
            raise HTTPException(status_code=404, detail="Document relais introuvable")
        ag.file_key = meta["object_key"]
        db.commit()

    PENDING_UPLOADS.pop(upload_id, None)
    return {
        "upload_id": upload_id,
        "object_key": meta["object_key"],
        "status": "completed",
    }