import { useEffect, useRef, useState } from "react";
import { findingCount } from "../counts";
import { labelForRecordType } from "../config";
import { recordTypesFromRuns } from "../setupRows";
import { StatusBadge } from "./badges";
import { HashLink } from "./HashLink";
import { ErrorNote, LoadingNote } from "./notices";

function displayTime(value) {
  return value || "—";
}

export function RunHistory({ api }) {
  const [runs, setRuns] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setRuns(null);
    setError("");
    api
      .listRuns()
      .then((next) => {
        if (!cancelled) {
          setRuns(next);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  async function changeStatus(runId, action) {
    if (busyRef.current) {
      return;
    }
    busyRef.current = true;
    setBusyId(runId);
    setError("");
    try {
      const updated = await api[action](runId);
      if (!mountedRef.current) {
        return;
      }
      setRuns((current) =>
        (current || []).map((item) => (item.id === runId ? JSON.parse(JSON.stringify(updated)) : item))
      );
      const next = await api.listRuns();
      if (!mountedRef.current) {
        return;
      }
      setRuns(next);
    } catch (err) {
      if (mountedRef.current) {
        setError(err.message);
      }
    } finally {
      busyRef.current = false;
      if (mountedRef.current) {
        setBusyId("");
      }
    }
  }

  const typeColumns = recordTypesFromRuns(runs || []);
  const columnCount = 6 + typeColumns.length;

  return (
    <section data-screen="history">
      <h2>Run history</h2>
      <p>Counts are findings for that record type. Partial runs cannot be compared.</p>
      <ErrorNote>{error}</ErrorNote>
      {runs == null && !error ? <LoadingNote>Loading runs…</LoadingNote> : null}
      {runs ? (
        <table>
          <caption>Recon runs</caption>
          <thead>
            <tr>
              <th scope="col">Run</th>
              <th scope="col">Status</th>
              <th scope="col">Started</th>
              <th scope="col">Ended</th>
              <th scope="col">Run by</th>
              {typeColumns.map((type) => (
                <th key={type} scope="col">
                  {labelForRecordType(type)}
                </th>
              ))}
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {runs.length === 0 ? (
              <tr>
                <td colSpan={columnCount}>
                  <p className="bspre-empty" role="status">
                    No runs yet.
                  </p>
                </td>
              </tr>
            ) : (
              runs.map((run) => (
                <tr key={run.id}>
                  <td>
                    <HashLink to={`/runs/${encodeURIComponent(run.id)}`}>{run.id}</HashLink>
                  </td>
                  <td>
                    <StatusBadge status={run.status} partial={run.partial} />
                  </td>
                  <td>{displayTime(run.startedAt)}</td>
                  <td>{displayTime(run.endedAt)}</td>
                  <td>{run.startedBy}</td>
                  {typeColumns.map((type) => (
                    <td key={type} className="bspre-num">
                      <span className="bspre-sr">{labelForRecordType(type)} findings </span>
                      {findingCount(run.counts && run.counts[type])}
                    </td>
                  ))}
                  <td>
                    {run.status === "running" ? (
                      <button
                        type="button"
                        onClick={() => changeStatus(run.id, "pauseRun")}
                        disabled={Boolean(busyId)}
                      >
                        Pause<span className="bspre-sr"> {run.id}</span>
                      </button>
                    ) : null}
                    {run.status === "paused" ? (
                      <button
                        type="button"
                        onClick={() => changeStatus(run.id, "resumeRun")}
                        disabled={Boolean(busyId)}
                      >
                        Resume<span className="bspre-sr"> {run.id}</span>
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}
