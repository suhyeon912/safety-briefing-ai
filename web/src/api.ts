import type { Briefing, ScenarioSummary, ScenarioView } from "@sba/shared";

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
};
