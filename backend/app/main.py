
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import Any
from datetime import datetime
import json

from .database import Base, engine, SessionLocal
from .models import Workflow, WorkflowRun

Base.metadata.create_all(bind=engine)

app = FastAPI(title="FlowAutomate API")

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5177",
        "https://flowautomate-cyan.vercel.app",
        "https://flowautomate-b4n6ku8xy-hachemiabderrahmen2-sketch.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class WorkflowStep(BaseModel):
    type: str
    name: str
    config: dict[str, Any] = Field(default_factory=dict)


class WorkflowCreate(BaseModel):
    name: str
    description: str = ""
    steps: list[WorkflowStep]


class RunRequest(BaseModel):
    input_data: dict[str, Any] = Field(default_factory=dict)


def execute_workflow(steps, input_data):
    data = input_data.copy()
    logs = []

    for index, step in enumerate(steps, start=1):
        step_type = step["type"]
        config = step.get("config", {})
        name = step.get("name", f"Step {index}")

        if step_type == "set_value":
            key = config.get("key")
            value = config.get("value")

            if not key:
                raise ValueError(f"{name}: key is required")

            data[key] = value
            logs.append(f"{name}: Set {key}")

        elif step_type == "uppercase":
            key = config.get("key")

            if key not in data:
                raise ValueError(f"{name}: {key} does not exist")

            data[key] = str(data[key]).upper()
            logs.append(f"{name}: Converted {key} to uppercase")

        elif step_type == "condition":
            key = config.get("key")
            expected = config.get("equals")

            if data.get(key) != expected:
                logs.append(f"{name}: Condition not met; workflow stopped")
                break

            logs.append(f"{name}: Condition passed")

        elif step_type == "notification":
            message = config.get("message", "Workflow completed")
            logs.append(f"{name}: Notification: {message}")

        else:
            raise ValueError(f"Unsupported step type: {step_type}")

    return data, logs


@app.get("/")
def home():
    return {"message": "FlowAutomate API is running"}


@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    return {
        "workflows": db.query(Workflow).count(),
        "active": db.query(Workflow).filter(Workflow.active == True).count(),
        "runs": db.query(WorkflowRun).count(),
        "successful": db.query(WorkflowRun).filter(
            WorkflowRun.status == "success"
        ).count()
    }


@app.get("/api/workflows")
def list_workflows(db: Session = Depends(get_db)):
    items = db.query(Workflow).order_by(
        Workflow.created_at.desc()
    ).all()

    return [
        {
            "id": item.id,
            "name": item.name,
            "description": item.description,
            "steps": json.loads(item.steps),
            "active": item.active,
            "created_at": item.created_at.isoformat()
        }
        for item in items
    ]


@app.post("/api/workflows")
def create_workflow(
    request: WorkflowCreate,
    db: Session = Depends(get_db)
):
    if not request.steps:
        raise HTTPException(400, "Workflow needs at least one step")

    item = Workflow(
        name=request.name,
        description=request.description,
        steps=json.dumps(
            [step.model_dump() for step in request.steps]
        )
    )

    db.add(item)
    db.commit()
    db.refresh(item)

    return {"id": item.id, "message": "Workflow created"}


@app.post("/api/workflows/{workflow_id}/run")
def run_workflow(
    workflow_id: int,
    request: RunRequest,
    db: Session = Depends(get_db)
):
    workflow = db.query(Workflow).filter(
        Workflow.id == workflow_id
    ).first()

    if not workflow:
        raise HTTPException(404, "Workflow not found")

    if not workflow.active:
        raise HTTPException(400, "Workflow is inactive")

    run = WorkflowRun(
        workflow_id=workflow.id,
        status="running",
        input_data=json.dumps(request.input_data)
    )

    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        output, logs = execute_workflow(
            json.loads(workflow.steps),
            request.input_data
        )

        run.status = "success"
        run.output_data = json.dumps(output, ensure_ascii=False)
        run.logs = "\n".join(logs)

    except Exception as error:
        run.status = "failed"
        run.logs = str(error)

    db.commit()
    db.refresh(run)

    return {
        "run_id": run.id,
        "status": run.status,
        "output": json.loads(run.output_data),
        "logs": run.logs
    }


@app.get("/api/runs")
def list_runs(db: Session = Depends(get_db)):
    runs = db.query(WorkflowRun).order_by(
        WorkflowRun.started_at.desc()
    ).limit(50).all()

    return [
        {
            "id": item.id,
            "workflow_id": item.workflow_id,
            "status": item.status,
            "input": json.loads(item.input_data),
            "output": json.loads(item.output_data),
            "logs": item.logs,
            "started_at": item.started_at.isoformat()
        }
        for item in runs
    ]


@app.delete("/api/workflows/{workflow_id}")
def delete_workflow(
    workflow_id: int,
    db: Session = Depends(get_db)
):
    workflow = db.query(Workflow).filter(
        Workflow.id == workflow_id
    ).first()

    if not workflow:
        raise HTTPException(404, "Workflow not found")

    db.query(WorkflowRun).filter(
        WorkflowRun.workflow_id == workflow_id
    ).delete()

    db.delete(workflow)
    db.commit()

    return {"message": "Workflow deleted"}
