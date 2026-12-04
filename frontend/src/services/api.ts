
const API = import.meta.env.PROD
  ? "https://flowautomate-cvap.onrender.com/api"
  : "http://127.0.0.1:8004/api";

async function request(path: string, options?: RequestInit) {
  const response = await fetch(`${API}${path}`, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Request failed");
  }

  return data;
}

export const getDashboard = () => request("/dashboard");
export const getWorkflows = () => request("/workflows");
export const getRuns = () => request("/runs");

export const createWorkflow = (workflow: {
  name: string;
  description: string;
  steps: { type: string; name: string; config: Record<string, unknown> }[];
}) =>
  request("/workflows", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(workflow),
  });

export const runWorkflow = (id: number, input_data: Record<string, unknown>) =>
  request(`/workflows/${id}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input_data }),
  });

export const deleteWorkflow = (id: number) =>
  request(`/workflows/${id}`, { method: "DELETE" });
