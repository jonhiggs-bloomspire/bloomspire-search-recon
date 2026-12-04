import { useCallback, useEffect, useRef, useState } from "react";
import { overallCounts } from "../counts";
import { labelForRecordType } from "../config";
import { formatSiebelDateTime } from "../dates";
import { RecordTypeBadge, StatusBadge } from "./badges";
import { HashLink } from "./HashLink";
import { ErrorNote, LoadingNote } from "./notices";
import { RunConfigTable } from "./RunConfigTable";

const COLUMNS = [
  ["siebel", "Siebel count"],
  ["es", "ES count"],
  ["matched", "Matched"],
  ["siebelOnly", "Siebel only"],
  ["esOnly", "ES only"],
  ["stale", "Stale"],
];

export const RUN_REFRESH_MS = 5000;

function progressText(run) {
  const checkpoint = run.lastCheckpoint ? ` Last checkpoint ${run.lastCheckpoint}.` : "";
  return `Chunks ${run.chunksDone} of ${run.chunksTotal}.${checkpoint}`;
}

export function RunSummary({ api, runId }) {
  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);
  const requestIdRef = useRef(0);
  const runIdRef = useRef(runId);
  const inFlightRef = useRef(false);
  const busyRef = useRef(false);

  runIdRef.current = runId;
  const status = run && run.id === runId ? run.status : "";

  const applyRun = useCallback((next) => {
    setRun(next);
    setError("");
    setRefreshedAt(new Date());
  }, []);

  const load = useCallback((manual = false) => {
    if (inFlightRef.current || busyRef.current) {
      return;
    }
    const requestedId = runIdRef.current;
    const requestId = ++requestIdRef.current;
    inFlightRef.current = true;
    setLoading(true);
    if (manual) {
      setRefreshing(true);
    }
    api
      .getRun(requestedId)
      .then((next) => {
        if (requestId !== requestIdRef.current || runIdRef.current !== requestedId) {
          return;
        }
        applyRun(next);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current || runIdRef.current !== requestedId) {
          return;
        }
        setError(err && err.message ? err.message : "Could not refresh the run.");
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          inFlightRef.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      });
  }, [api, applyRun]);

  useEffect(() => {
    setRun(null);
    setError("");
    setRefreshedAt(null);
    setBusy(false);
    setRefreshing(false);
    busyRef.current = false;
    inFlightRef.current = false;
    load();
    return () => {
      requestIdRef.current += 1;
      inFlightRef.current = false;
      busyRef.current = false;
    };
  }, [api, runId, load]);

  useEffect(() => {
    if (status !== "running") {
      return undefined;
    }
    const timer = setInterval(() => {
      load(false);
    }, RUN_REFRESH_MS);
    return () => {
      clearInterval(timer);
    };
  }, [runId, status, load]);

  async function changeStatus(action) {
    const requestedId = runIdRef.current;
    const requestId = ++requestIdRef.current;
    inFlightRef.current = false;
    busyRef.current = true;
    setLoading(false);
    setRefreshing(false);
    setBusy(true);
    setError("");
    try {
      const next = await api[action](requestedId);
      if (requestId !== requestIdRef.current || runIdRef.current !== requestedId) {
        return;
      }
      applyRun(next);
    } catch (err) {
      if (requestId !== requestIdRef.current || runIdRef.current !== requestedId) {
        return;
      }
      setError(err.message);
    } finally {
      if (requestId === requestIdRef.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }

  function onRefresh() {
    load(true);
  }

  const showProgress = run && (run.status === "running" || run.status === "paused");
  const percent = run && run.chunksTotal ? Math.round((run.chunksDone / run.chunksTotal) * 100) : 0;

  return (
    <section data-screen="summary">
      <div className="bspre-summary-head">
        <h2>Run summary</h2>
        <div className="bspre-actions">
          <button type="button" onClick={onRefresh} disabled={busy || loading} aria-busy={busy || loading}>
            {refreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>
      {refreshedAt ? <p className="bspre-hint">Last refreshed {formatSiebelDateTime(refreshedAt)}</p> : null}
      <ErrorNote>{error}</ErrorNote>
      {run == null && !error ? <LoadingNote>Loading run…</LoadingNote> : null}
      {run ? (
        <>
          <div className="bspre-card">
            <div className="bspre-summary-head">
              <div>
                <p className="bspre-run-id">{run.id}</p>
                <StatusBadge status={run.status} partial={run.partial} />
              </div>
              <div className="bspre-actions">
                {run.status === "running" ? (
                  <button type="button" onClick={() => changeStatus("pauseRun")} disabled={busy}>
                    Pause
                  </button>
                ) : null}
                {run.status === "paused" ? (
                  <button type="button" onClick={() => changeStatus("resumeRun")} disabled={busy}>
                    Resume
                  </button>
                ) : null}
                <HashLink className="bspre-button-link" to={`/runs/${encodeURIComponent(run.id)}/findings`}>
                  View findings
                </HashLink>
                {!run.partial && run.status === "done" ? (
                  <HashLink className="bspre-button-link" to={`/compare?current=${encodeURIComponent(run.id)}`}>
                    Compare this run
                  </HashLink>
                ) : null}
              </div>
            </div>
            {run.partial ? (
              <p className="bspre-partial" role="status">
                Partial run. This run stopped before every chunk finished, so it cannot be compared.
              </p>
            ) : null}
            {run.errorMessage ? <ErrorNote>{run.errorMessage}</ErrorNote> : null}
            {showProgress ? (
              <div className="bspre-progress-block" aria-live="polite">
                <div
                  className="bspre-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={run.chunksTotal}
                  aria-valuenow={run.chunksDone}
                  aria-valuetext={progressText(run)}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
                <p>{progressText(run)}</p>
              </div>
            ) : null}
            <dl className="bspre-meta">
              <div>
                <dt>Started</dt>
                <dd>{run.startedAt || "—"}</dd>
              </div>
              <div>
                <dt>Ended</dt>
                <dd>{run.endedAt || "—"}</dd>
              </div>
              <div>
                <dt>Run by</dt>
                <dd>{run.startedBy}</dd>
              </div>
              <div>
                <dt>Stale tolerance</dt>
                <dd>{run.toleranceSeconds} seconds</dd>
              </div>
              <div>
                <dt>Chunks</dt>
                <dd>
                  {run.chunksDone} of {run.chunksTotal}
                </dd>
              </div>
              <div>
                <dt>Record types</dt>
                <dd className="bspre-badge-row">
                  {run.recordTypes.map((type) => (
                    <RecordTypeBadge key={type} recordType={type} />
                  ))}
                </dd>
              </div>
            </dl>
            <p className="bspre-note">
              Siebel and search index timestamps are compared as clock times, so the time zones must match.
            </p>
          </div>
          <h3>Run config</h3>
          <p>Search spec, chunk size, and PIT keep-alive are the values this run used. Later edits to setup do not change them.</p>
          <RunConfigTable runConfig={run.runConfig} />
          <table>
            <caption>Counts by record type</caption>
            <thead>
              <tr>
                <th scope="col">Record type</th>
                {COLUMNS.map(([key, label]) => (
                  <th key={key} scope="col" className="bspre-num">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {run.recordTypes.map((type) => {
                const counts = (run.counts && run.counts[type]) || {};
                return (
                  <tr key={type}>
                    <th scope="row">{labelForRecordType(type)}</th>
                    {COLUMNS.map(([key]) => (
                      <td key={key} className="bspre-num">
                        {counts[key] || 0}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr>
                <th scope="row">Overall</th>
                {COLUMNS.map(([key]) => (
                  <td key={key} className="bspre-num">
                    {overallCounts(run)[key]}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </>
      ) : null}
    </section>
  );
}
