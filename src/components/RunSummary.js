import { useEffect, useRef, useState } from "react";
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

function snapshotRun(run) {
  if (run == null || typeof run !== "object") {
    return null;
  }
  return JSON.parse(JSON.stringify(run));
}

function isOpenRun(status) {
  return status === "running" || status === "paused";
}

export function RunSummary({ api, runId }) {
  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);
  const refreshRef = useRef(() => {});
  const scheduleRef = useRef(() => {});
  const clearPollRef = useRef(() => {});
  const runIdRef = useRef(runId);
  const epochRef = useRef(0);
  const statusChangeRef = useRef(false);

  runIdRef.current = runId;

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let timer = 0;
    let keepPolling = false;
    epochRef.current += 1;
    statusChangeRef.current = false;

    function clearTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
    }

    function armTimer() {
      clearTimer();
      if (cancelled || !keepPolling) {
        return;
      }
      timer = setTimeout(() => {
        timer = 0;
        load();
      }, RUN_REFRESH_MS);
    }

    function schedule(status) {
      keepPolling = isOpenRun(status);
      armTimer();
    }

    // One getRun at a time. An older response is ignored after a newer
    // refresh, pause, resume, or run change.
    function load() {
      if (cancelled || inFlight || statusChangeRef.current) {
        return;
      }
      clearTimer();
      inFlight = true;
      const epoch = epochRef.current;
      const requestedId = runId;
      api
        .getRun(requestedId)
        .then((next) => {
          if (cancelled || epoch !== epochRef.current || runIdRef.current !== requestedId) {
            return;
          }
          setRun(snapshotRun(next));
          setError("");
          setRefreshedAt(new Date());
          schedule(next && next.status);
        })
        .catch((err) => {
          if (cancelled || epoch !== epochRef.current || runIdRef.current !== requestedId) {
            return;
          }
          setError(err && err.message ? err.message : "Could not refresh the run.");
          if (keepPolling) {
            armTimer();
          }
        })
        .finally(() => {
          inFlight = false;
        });
    }

    setRun(null);
    setError("");
    setRefreshedAt(null);
    refreshRef.current = () => {
      if (cancelled || inFlight || statusChangeRef.current) {
        return;
      }
      load();
    };
    scheduleRef.current = (status) => {
      if (cancelled) {
        return;
      }
      schedule(status);
    };
    clearPollRef.current = () => {
      clearTimer();
    };
    load();

    return () => {
      cancelled = true;
      epochRef.current += 1;
      clearTimer();
      refreshRef.current = () => {};
      scheduleRef.current = () => {};
      clearPollRef.current = () => {};
    };
  }, [api, runId]);

  async function changeStatus(action) {
    const requestedId = runId;
    const epoch = epochRef.current + 1;
    epochRef.current = epoch;
    statusChangeRef.current = true;
    clearPollRef.current();
    setBusy(true);
    setError("");
    try {
      const next = await api[action](requestedId);
      if (epoch !== epochRef.current || runIdRef.current !== requestedId) {
        return;
      }
      setRun(snapshotRun(next));
      setRefreshedAt(new Date());
      scheduleRef.current(next && next.status);
    } catch (err) {
      if (epoch !== epochRef.current || runIdRef.current !== requestedId) {
        return;
      }
      setError(err.message);
      scheduleRef.current(run && run.status);
    } finally {
      if (epoch === epochRef.current) {
        statusChangeRef.current = false;
        setBusy(false);
      }
    }
  }

  function onRefresh() {
    refreshRef.current();
  }

  const showProgress = run && (run.status === "running" || run.status === "paused");
  const percent = run && run.chunksTotal ? Math.round((run.chunksDone / run.chunksTotal) * 100) : 0;

  return (
    <section data-screen="summary">
      <div className="bspre-summary-head">
        <h2>Run summary</h2>
        <div className="bspre-actions">
          <button type="button" onClick={onRefresh}>
            Refresh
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
              Siebel and Elasticsearch timestamps are compared as clock times. The time zones must match.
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
