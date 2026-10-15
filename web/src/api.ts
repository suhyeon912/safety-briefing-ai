import type { Briefing, ScenarioSummary, ScenarioView, TestSession } from "@sba/shared";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}

export const api = {
  scenarios: () => request<ScenarioSummary[]>("/api/scenarios"),
  scenario: (id: string) => request<ScenarioView>(`/api/scenarios/${id}`),
  briefing: (scenarioId: string, fresh = false) =>
    request<Briefing>("/api/briefing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenarioId, fresh }),
    }),
  snapshotStatus: () => request<Record<string, boolean>>("/api/snapshots"),
  snapshot: (scenarioId: string) => request<Briefing>(`/api/snapshots/${scenarioId}`),
  saveSnapshot: (scenarioId: string) =>
    request<Briefing>(`/api/snapshots/${scenarioId}`, { method: "POST" }),
  sessions: () => request<TestSession[]>("/api/test-sessions"),
  saveSession: (session: TestSession) =>
    request<{ saved: string }>("/api/test-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(session),
    }),
};
