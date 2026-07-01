"""
routers/pipeline.py — FastAPI router for the /api/pipeline-stages endpoint.

Role in architecture:
    Provides the ordered list of pipeline stages used by the Kanban board,
    contact form dropdowns, and stage filter. Stages are seeded on startup;
    user-editable in Milestone 8.

Endpoints:
    GET /api/pipeline-stages — List all stages, ordered by order_index.

What calls this:
    - main.py (includes this router with prefix="/api")

What this calls:
    - database.get_db
    - models.PipelineStage
    - schemas.PipelineStageResponse
"""

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models.contact import PipelineStage
from schemas.contact import PipelineStageResponse

router = APIRouter(tags=["pipeline"])


@router.get("/pipeline-stages", response_model=List[PipelineStageResponse])
def list_pipeline_stages(db: Session = Depends(get_db)) -> List[PipelineStageResponse]:
    """Return all pipeline stages sorted by display order.

    Returns:
        List of PipelineStageResponse sorted by order_index ascending.
        Used by: contact form stage dropdown, Kanban column order, filters.
    """
    stages = db.query(PipelineStage).order_by(PipelineStage.order_index).all()
    return stages
