import { useEffect, useState } from "react";
import { CompareScreen } from "./components/CompareScreen";
import { FindingsDetail } from "./components/FindingsDetail";
import { HashLink } from "./components/HashLink";
import { RunHistory } from "./components/RunHistory";
import { RunSummary } from "./components/RunSummary";
import { SetupScreen } from "./components/SetupScreen";
import { ErrorNote, LoadingNote } from "./components/notices";
import { newestRun } from "./runs";
import { navigate, parseHash } from "./router";

function runPath(runId, findings) {
  const path = `/runs/${encodeURIComponent(runId)}`;
  return findings ? `${path}/findings` : path;
}

function UnresolvedRun({ screen, heading, status, error }) {
  return (
    <section data-screen={screen}>
      <h2>{heading}</h2>
      {status === "error" ? <ErrorNote>{error}</ErrorNote> : null}
      {status === "empty" ? (
        <>
          <p className="bspre-empty" role="status">
            No runs yet.
          </p>
          <p>
            <HashLink className="bspre-button-link" to="/setup">
              Start a run
            </HashLink>
          </p>
        </>
      ) : null}
      {status !== "error" && status !== "empty" ? <LoadingNote>Loading run…</LoadingNote> : null}
    </section>
  );
}

export function App({ api, config }) {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  const [lastRunId, setLastRunId] = useState("");
  const needsResolve = (route.name === "summary" || route.name === "findings") && !route.runId;
  const resolveKey = needsResolve ? route.name : "";
  const [resolve, setResolve] = useState({ key: resolveKey, status: "loading", error: "" });

  if (resolve.key !== resolveKey) {
    setResolve({ key: resolveKey, status: "loading", error: "" });
  }

  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (route.runId) {
      setLastRunId(route.runId);
    }
  }, [route.runId]);

  useEffect(() => {
    if (!needsResolve) {
      return undefined;
    }
    let cancelled = false;
    const key = route.name;
    api
      .listRuns()
      .then((runs) => {
        if (cancelled) {
          return;
        }
        const latest = newestRun(runs);
        if (!latest) {
          setResolve({ key, status: "empty", error: "" });
          return;
        }
        navigate(key === "findings" ? runPath(latest.id, true) : runPath(latest.id, false));
      })
      .catch((err) => {
        if (cancelled) {
          return;
        }
        setResolve({
          key,
          status: "error",
          error: err && err.message ? err.message : "Could not load runs.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, [api, needsResolve, route.name]);

  const selectedRunId = route.runId || lastRunId;
  const nav = [
    { name: "setup", label: "Setup", to: "/setup" },
    { name: "history", label: "Run history", to: "/history" },
    { name: "summary", label: "Summary", to: selectedRunId ? runPath(selectedRunId, false) : "/summary" },
    { name: "findings", label: "Findings", to: selectedRunId ? runPath(selectedRunId, true) : "/findings" },
    { name: "compare", label: "Compare", to: "/compare" },
  ];

  return (
    <div className="bspre-app">
      <header className="bspre-header">
        <div>
          <h1>Bloomspire Search Recon</h1>
          <p>Reconcile Siebel with the bloomspire search index.</p>
        </div>
        {config.api === "mock" ? <span className="bspre-mock">MOCK DATA</span> : null}
      </header>
      <nav className="bspre-nav" aria-label="Recon">
        {nav.map((item) =>
          item.to ? (
            <HashLink key={item.name} to={item.to} aria-current={route.name === item.name ? "page" : undefined}>
              {item.label}
            </HashLink>
          ) : (
            <span key={item.name} className="bspre-nav-disabled" aria-disabled="true">
              {item.label}
            </span>
          )
        )}
      </nav>
      {route.name === "setup" ? <SetupScreen api={api} /> : null}
      {route.name === "history" ? <RunHistory api={api} /> : null}
      {route.name === "summary" && route.runId ? <RunSummary api={api} runId={route.runId} /> : null}
      {route.name === "summary" && !route.runId ? (
        <UnresolvedRun screen="summary" heading="Run summary" status={resolve.status} error={resolve.error} />
      ) : null}
      {route.name === "findings" && route.runId ? (
        <FindingsDetail
          api={api}
          runId={route.runId}
          pageSize={config.pageSize}
          appBase={config.siebelAppBase}
        />
      ) : null}
      {route.name === "findings" && !route.runId ? (
        <UnresolvedRun screen="findings" heading="Findings" status={resolve.status} error={resolve.error} />
      ) : null}
      {route.name === "compare" ? (
        <CompareScreen
          api={api}
          initialBaseline={route.baselineId}
          initialCurrent={route.currentId}
          appBase={config.siebelAppBase}
        />
      ) : null}
    </div>
  );
}
