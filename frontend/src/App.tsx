
import { useEffect, useState } from "react";
import {
  Workflow, Plus, Play, Trash2, Activity, CheckCircle2,
  XCircle, Clock, Zap, Settings2, X, RefreshCw,
  GitBranch, History, Layers, ArrowRight
} from "lucide-react";

import {
  getDashboard, getWorkflows, getRuns,
  createWorkflow, runWorkflow, deleteWorkflow
} from "./services/api";

import "./App.css";

type Step = {
  type: string;
  name: string;
  config: Record<string, unknown>;
};

type WorkflowItem = {
  id: number;
  name: string;
  description: string;
  steps: Step[];
  active: boolean;
  created_at: string;
};

type RunItem = {
  id: number;
  workflow_id: number;
  status: string;
  output: Record<string, unknown>;
  logs: string;
  started_at: string;
};

const initialStep: Step = {
  type: "set_value",
  name: "Set customer name",
  config: { key: "customer", value: "Ahmed" },
};

export default function App() {
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [runs, setRuns] = useState<RunItem[]>([]);
  const [stats, setStats] = useState({
    workflows: 0, active: 0, runs: 0, successful: 0
  });

  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<Step[]>([{ ...initialStep }]);
  const [running, setRunning] = useState<number | null>(null);
  const [result, setResult] = useState<RunItem | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    try {
      const [dashboard, workflowData, runData] = await Promise.all([
        getDashboard(), getWorkflows(), getRuns()
      ]);
      setStats(dashboard);
      setWorkflows(workflowData);
      setRuns(runData);
      setError("");
    } catch {
      setError("Cannot connect to FlowAutomate server. Check the backend.");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function updateStep(index: number, field: string, value: string) {
    setSteps(current => current.map((step, i) => {
      if (i !== index) return step;

      const config = { ...step.config };

      if (field === "type") {
        const defaults: Record<string, Record<string, unknown>> = {
          set_value: { key: "customer", value: "Ahmed" },
          uppercase: { key: "customer" },
          condition: { key: "status", equals: "approved" },
          notification: { message: "Workflow completed" },
        };

        return {
          ...step,
          type: value,
          name: value.replace(/_/g, " "),
          config: defaults[value] || {},
        };
      }

      if (field === "name") return { ...step, name: value };

      config[field] = value;
      return { ...step, config };
    }));
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || steps.length === 0) return;

    setLoading(true);
    setError("");

    try {
      await createWorkflow({ name, description, steps });
      setShowModal(false);
      setName("");
      setDescription("");
      setSteps([{ ...initialStep }]);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Creation failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleRun(id: number) {
    setRunning(id);
    setResult(null);
    setError("");

    try {
      const data = await runWorkflow(id, {});
      setResult(data);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed");
    } finally {
      setRunning(null);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Delete this workflow and its run history?")) return;

    try {
      await deleteWorkflow(id);
      if (result?.workflow_id === id) setResult(null);
      await refresh();
    } catch {
      setError("Could not delete workflow.");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Zap size={24} /></div>
          <div>
            <h2>FlowAutomate</h2>
            <span>WORKFLOW PLATFORM</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <div className="nav-item active"><Workflow size={18} /> Workflows</div>
        <div className="nav-item"><History size={18} /> Execution History</div>
        <div className="nav-item"><Settings2 size={18} /> Automation Settings</div>

        <div className="sidebar-bottom">
          <span className="status-dot" /> Automation Engine Online
          <span className="version">v1.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><span className="breadcrumb">Workspace / </span><strong>Automation</strong></div>
          <div className="online"><span /> System Online</div>
        </header>

        <section className="welcome">
          <div>
            <span className="eyebrow"><GitBranch size={14} /> WORKFLOW AUTOMATION</span>
            <h1>Automate work.<br /><span>Focus on growth.</span></h1>
            <p>Build, execute and monitor your business workflows in one place.</p>
          </div>
          <div className="hero-icon"><Workflow size={75} /></div>
        </section>

        {error && (
          <div className="error-banner">
            {error}
            <button onClick={() => setError("")}><X size={16} /></button>
          </div>
        )}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple"><Workflow /></div>
            <div><span>Total Workflows</span><h2>{stats.workflows}</h2></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><Activity /></div>
            <div><span>Active Workflows</span><h2>{stats.active}</h2></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue"><Play /></div>
            <div><span>Total Executions</span><h2>{stats.runs}</h2></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon orange"><CheckCircle2 /></div>
            <div><span>Successful Runs</span><h2>{stats.successful}</h2></div>
          </div>
        </section>

        <section className="section-heading">
          <div>
            <h2>Workflow Library</h2>
            <p>Manage and execute your business automations</p>
          </div>
          <div className="heading-actions">
            <button className="refresh-button" onClick={refresh}><RefreshCw size={16} /></button>
            <button className="primary-button" onClick={() => setShowModal(true)}>
              <Plus size={17} /> Create Workflow
            </button>
          </div>
        </section>

        <section className="workflow-grid">
          {workflows.map(item => (
            <article className="workflow-card" key={item.id}>
              <div className="workflow-card-top">
                <div className="workflow-icon"><Workflow size={21} /></div>
                <span className="active-label"><span /> Active</span>
              </div>
              <h3>{item.name}</h3>
              <p>{item.description || "No description provided."}</p>
              <div className="step-count"><Layers size={14} /> {item.steps.length} steps</div>
              <div className="workflow-footer">
                <button
                  className="run-button"
                  disabled={running !== null || !item.active}
                  onClick={() => handleRun(item.id)}
                >
                  {running === item.id
                    ? <><RefreshCw className="spin" size={15} /> Running</>
                    : <><Play size={15} /> Run Workflow</>}
                </button>
                <button className="delete-button" onClick={() => handleDelete(item.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </article>
          ))}

          {workflows.length === 0 && (
            <div className="empty-state">
              <Workflow size={35} />
              <strong>No workflows yet</strong>
              <span>Create your first automation to get started.</span>
              <button className="primary-button" onClick={() => setShowModal(true)}>
                <Plus size={16} /> Create Workflow
              </button>
            </div>
          )}
        </section>

        {result && (
          <section className="panel result-panel">
            <div className="panel-header">
              <div>
                <h3><CheckCircle2 size={19} /> Latest Execution Result</h3>
                <p>Run #{result.id}</p>
              </div>
              <button className="close-result" onClick={() => setResult(null)}><X size={18} /></button>
            </div>
            <div className={`run-status ${result.status}`}>
              {result.status === "success" ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
              {result.status.toUpperCase()}
            </div>
            <h4>Output</h4>
            <pre>{JSON.stringify(result.output, null, 2)}</pre>
            <h4>Execution Logs</h4>
            <pre>{result.logs || "No logs available."}</pre>
          </section>
        )}

        <section className="panel history-panel">
          <div className="panel-header">
            <div>
              <h3><History size={19} /> Recent Executions</h3>
              <p>Monitor your workflow activity</p>
            </div>
            <span className="history-count">{runs.length} records</span>
          </div>
          <div className="history-list">
            {runs.slice(0, 8).map(run => (
              <div className="history-row" key={run.id}>
                <div className={`history-icon ${run.status}`}>
                  {run.status === "success" ? <CheckCircle2 size={17} /> :
                   run.status === "failed" ? <XCircle size={17} /> :
                   <Clock size={17} />}
                </div>
                <div className="history-info">
                  <strong>Workflow #{run.workflow_id}</strong>
                  <span>{new Date(run.started_at).toLocaleString()}</span>
                </div>
                <span className={`status-pill ${run.status}`}>{run.status}</span>
                <button className="details-button" onClick={() => setResult(run)}>
                  Details <ArrowRight size={14} />
                </button>
              </div>
            ))}
            {runs.length === 0 && (
              <div className="empty-history">No executions recorded yet.</div>
            )}
          </div>
        </section>
      </main>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <form className="modal" onSubmit={handleCreate} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div><h2>Create Workflow</h2><p>Define your automation steps</p></div>
              <button type="button" className="close-result" onClick={() => setShowModal(false)}><X /></button>
            </div>

            <label>Workflow Name</label>
            <input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Customer Onboarding" />

            <label>Description</label>
            <input value={description} onChange={e => setDescription(e.target.value)} placeholder="What does this workflow do?" />

            <div className="steps-heading">
              <strong>Automation Steps</strong>
              <button type="button" className="add-step" onClick={() => setSteps([...steps, { ...initialStep, config: { ...initialStep.config } }])}>
                <Plus size={14} /> Add Step
              </button>
            </div>

            {steps.map((step, index) => (
              <div className="step-editor" key={index}>
                <div className="step-editor-heading">
                  <span>STEP {index + 1}</span>
                  {steps.length > 1 && (
                    <button type="button" onClick={() => setSteps(steps.filter((_, i) => i !== index))}><Trash2 size={14} /></button>
                  )}
                </div>

                <input value={step.name} onChange={e => updateStep(index, "name", e.target.value)} placeholder="Step name" />

                <select value={step.type} onChange={e => updateStep(index, "type", e.target.value)}>
                  <option value="set_value">Set a value</option>
                  <option value="uppercase">Convert text to uppercase</option>
                  <option value="condition">Check a condition</option>
                  <option value="notification">Add notification to log</option>
                </select>

                {step.type === "set_value" && <>
                  <input placeholder="Key" value={String(step.config.key ?? "")} onChange={e => updateStep(index, "key", e.target.value)} />
                  <input placeholder="Value" value={String(step.config.value ?? "")} onChange={e => updateStep(index, "value", e.target.value)} />
                </>}

                {step.type === "uppercase" && (
                  <input placeholder="Key to convert" value={String(step.config.key ?? "")} onChange={e => updateStep(index, "key", e.target.value)} />
                )}

                {step.type === "condition" && <>
                  <input placeholder="Key" value={String(step.config.key ?? "")} onChange={e => updateStep(index, "key", e.target.value)} />
                  <input placeholder="Expected value" value={String(step.config.equals ?? "")} onChange={e => updateStep(index, "equals", e.target.value)} />
                </>}

                {step.type === "notification" && (
                  <input placeholder="Notification message" value={String(step.config.message ?? "")} onChange={e => updateStep(index, "message", e.target.value)} />
                )}
              </div>
            ))}

            <div className="modal-actions">
              <button type="button" className="cancel-button" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="primary-button" disabled={loading}>
                {loading ? "Creating..." : <><Plus size={16} /> Create Workflow</>}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
