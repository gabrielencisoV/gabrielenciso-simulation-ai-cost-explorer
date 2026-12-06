"use client";

import { useEffect, useMemo, useState } from "react";
import { ALLOWED_MODELS, DEFAULT_MODEL } from "@/lib/models";

type ProjectOption = {
  projectId: string;
  projectSlug: string;
  projectName: string;
  clientId: string;
  clientSlug: string;
  clientName: string;
};

type RunResult = {
  run: {
    id: string;
    status: string;
    model: string;
    outputText?: string | null;
    generationId?: string | null;
    inputTokens?: number | null;
    outputTokens?: number | null;
    totalTokens?: number | null;
    errorMessage?: string | null;
  };
  tags?: string[];
  notice?: string;
  error?: string;
};

type ReportResult = {
  status: string;
  notice?: string;
  error?: string;
  refreshedAt?: string | null;
  windowStart?: string;
  windowEnd?: string;
  tags?: string[];
  rows: Array<{
    model: string;
    requestCount: number;
    totalCost: number;
    marketCost: number;
    inputTokens: number;
    outputTokens: number;
  }>;
};

/** Gateway costs are tiny in this demo; keep enough precision to show real usage. */
function money(value: number) {
  return `$${value.toFixed(6)}`;
}

/**
 * Single-page demo flow:
 * 1) load ownership options from external Postgres
 * 2) run one tagged Gateway request
 * 3) refresh Custom Reporting for the selected client
 *
 * Intentionally thin UI: the assessment value is the architecture + attribution path.
 */
export default function HomePage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectId, setProjectId] = useState("");
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [running, setRunning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [report, setReport] = useState<ReportResult | null>(null);

  // Derive the selected ownership row once so run/report calls stay consistent.
  const selected = useMemo(
    () => projects.find((project) => project.projectId === projectId) ?? null,
    [projects, projectId],
  );

  useEffect(() => {
    /** Pull canned client/project options from Neon on first paint. */
    async function loadProjects() {
      setLoadingProjects(true);
      setLoadError(null);
      try {
        const response = await fetch("/api/projects");
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "Failed to load projects");
        }
        setProjects(data.projects ?? []);
        if (data.projects?.[0]?.projectId) {
          setProjectId(data.projects[0].projectId);
        }
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Failed to load projects",
        );
      } finally {
        setLoadingProjects(false);
      }
    }

    void loadProjects();
  }, []);

  /**
   * Ask the server to create a pending run, tag it from DB ownership, and call Gateway.
   * Browser only sends projectId + model; it never chooses tags itself.
   */
  async function runTask() {
    if (!selected) return;
    setRunning(true);
    setRunResult(null);
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selected.projectId,
          model,
        }),
      });
      const data = await response.json();
      setRunResult(data);
    } catch (error) {
      setRunResult({
        run: {
          id: "local-error",
          status: "failed",
          model,
          errorMessage:
            error instanceof Error ? error.message : "Request failed",
        },
        error: error instanceof Error ? error.message : "Request failed",
      });
    } finally {
      setRunning(false);
    }
  }

  /**
   * Refresh the selected client's filtered cost report.
   * Empty/pending is a valid state while Gateway ingestion catches up.
   */
  async function refreshReport() {
    if (!selected) return;
    setRefreshing(true);
    try {
      const response = await fetch(
        `/api/report?clientId=${encodeURIComponent(selected.clientId)}`,
      );
      const data = await response.json();
      setReport(data);
    } catch (error) {
      setReport({
        status: "error",
        notice: "Report request failed in the browser.",
        error: error instanceof Error ? error.message : "Report failed",
        rows: [],
      });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main>
      <div className="topbar">
        <div className="brand">
          <svg
            className="brand-mark"
            viewBox="0 0 76 65"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
          </svg>
          <span>Simulation AI Cost Explorer</span>
          <span className="brand-sep">/</span>
          <span className="brand-sub">Demo</span>
        </div>
      </div>

      <header className="hero">
        <p className="eyebrow">Client cost attribution</p>
        <h1>See which client drove the model spend.</h1>
        <p className="lede">
          Pick a synthetic client/project from external Postgres, run one tagged
          AI Gateway request, then refresh Custom Reporting. Missing recent cost
          means pending ingestion, not zero.
        </p>
      </header>

      <div className="grid two">
        <section className="panel">
          <h2 className="section-title">Run a tagged task</h2>
          <p className="section-kicker">
            Ownership comes from Postgres. Tags are assigned server-side.
          </p>

          {loadingProjects ? <p className="notice">Loading projects…</p> : null}
          {loadError ? <p className="status error">{loadError}</p> : null}

          <div className="field">
            <label htmlFor="project">Client / project</label>
            <select
              id="project"
              value={projectId}
              onChange={(event) => setProjectId(event.target.value)}
              disabled={loadingProjects || projects.length === 0}
            >
              {projects.map((project) => (
                <option key={project.projectId} value={project.projectId}>
                  {project.clientName} / {project.projectName}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="model">Model</label>
            <select
              id="model"
              value={model}
              onChange={(event) =>
                setModel(event.target.value as typeof DEFAULT_MODEL)
              }
            >
              {ALLOWED_MODELS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="actions">
            <button
              className="button"
              onClick={() => void runTask()}
              disabled={!selected || running}
            >
              {running ? "Running…" : "Run tagged request"}
            </button>
            <button
              className="button secondary"
              onClick={() => void refreshReport()}
              disabled={!selected || refreshing}
            >
              {refreshing ? "Refreshing…" : "Refresh cost report"}
            </button>
          </div>

          <p className="notice">
            Tags are assigned server-side from DB ownership. Reviewers should
            expect reporting lag of a few minutes after a new run.
          </p>

          {selected ? (
            <div className="meta">
              <div>
                Selected: {selected.clientName} / {selected.projectName}
              </div>
              <div>
                Expected tags: client:{selected.clientSlug}, project:
                {selected.projectSlug}, env:development, demo:cost-explorer
              </div>
            </div>
          ) : null}

          {runResult ? (
            <div className="output">
              <div
                className={`status ${runResult.run.status === "succeeded" ? "ok" : "error"}`}
              >
                Run status: {runResult.run.status}
                {runResult.run.generationId
                  ? ` · ${runResult.run.generationId}`
                  : ""}
              </div>
              {runResult.notice ? <p className="notice">{runResult.notice}</p> : null}
              {runResult.error || runResult.run.errorMessage ? (
                <p className="status error">
                  {runResult.error || runResult.run.errorMessage}
                </p>
              ) : null}
              {runResult.run.outputText ? (
                <pre>{runResult.run.outputText}</pre>
              ) : null}
              <div className="meta">
                <div>Model: {runResult.run.model}</div>
                <div>
                  Tokens: {runResult.run.inputTokens ?? "—"} in /{" "}
                  {runResult.run.outputTokens ?? "—"} out /{" "}
                  {runResult.run.totalTokens ?? "—"} total
                </div>
                {runResult.tags ? <div>Tags: {runResult.tags.join(", ")}</div> : null}
              </div>
            </div>
          ) : null}
        </section>

        <section className="panel">
          <h2 className="section-title">Client cost report</h2>
          <p className="section-kicker">
            Gateway Custom Reporting for the selected client’s tags, scoped to
            the demo API key.
          </p>

          {report ? (
            <>
              <div
                className={`status ${report.status === "error" ? "error" : "ok"}`}
              >
                Report status: {report.status}
              </div>
              {report.notice ? <p className="notice">{report.notice}</p> : null}
              {report.error ? <p className="status error">{report.error}</p> : null}
              <div className="meta">
                <div>
                  Window (UTC): {report.windowStart ?? "—"} →{" "}
                  {report.windowEnd ?? "—"}
                </div>
                <div>Refreshed: {report.refreshedAt ?? "—"}</div>
                {report.tags ? <div>Filter tags: {report.tags.join(", ")}</div> : null}
              </div>
              <div className="table-wrap">
                {report.rows.length === 0 ? (
                  <pre>No rows yet. Treat as pending/empty, not $0.00.</pre>
                ) : (
                  <table>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Requests</th>
                        <th>Total cost</th>
                        <th>Market cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((row) => (
                        <tr key={`${row.model}-${row.requestCount}-${row.totalCost}`}>
                          <td>{row.model}</td>
                          <td>{row.requestCount}</td>
                          <td>{money(row.totalCost)}</td>
                          <td>{money(row.marketCost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          ) : (
            <p className="notice">
              Run a request, wait briefly if needed, then refresh the report.
            </p>
          )}
        </section>
      </div>

      <p className="footer-note">
        Architecture boundary: client/project records live in external Postgres.
        Simulation/GPU workloads stay outside Vercel. This app uses Next.js, AI
        SDK, and AI Gateway to attribute one representative model step.
      </p>
    </main>
  );
}
