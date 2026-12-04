import { createHashHref, hashFor, hashForPath, navigate, parseHash } from "./router";

const SIEBEL_VIEW = "/siebel/app/callcenter/enu?SWECmd=GotoView&SWEView=BSPRE+Elasticsearch+Recon+View";

test("parses setup, history, summary, findings, and compare hashes", () => {
  expect(parseHash("")).toEqual({ name: "setup" });
  expect(parseHash("#/setup")).toEqual({ name: "setup" });
  expect(parseHash("#/history")).toEqual({ name: "history" });
  expect(parseHash("#/summary")).toEqual({ name: "summary" });
  expect(parseHash("#/findings")).toEqual({ name: "findings" });
  expect(parseHash("#/runs/RUN-1042")).toEqual({ name: "summary", runId: "RUN-1042" });
  expect(parseHash("#/runs/RUN-1042/findings")).toEqual({ name: "findings", runId: "RUN-1042" });
  expect(parseHash("#/compare?baseline=RUN-1041&current=RUN-1042")).toEqual({
    name: "compare",
    baselineId: "RUN-1041",
    currentId: "RUN-1042",
  });
  expect(parseHash("#/compare")).toEqual({ name: "compare", baselineId: "", currentId: "" });
});

test("builds hashes and refires navigation when the hash is unchanged", () => {
  expect(hashFor({ name: "summary" })).toBe("#/summary");
  expect(hashFor({ name: "findings" })).toBe("#/findings");
  expect(hashFor({ name: "findings", runId: "RUN 1" })).toBe("#/runs/RUN%201/findings");
  expect(hashFor({ name: "compare", baselineId: "RUN-1041", currentId: "RUN-1042" })).toBe(
    "#/compare?baseline=RUN-1041&current=RUN-1042"
  );
  expect(hashForPath("/runs/RUN-1042/findings")).toBe("#/runs/RUN-1042/findings");
  window.history.replaceState(null, "", `${SIEBEL_VIEW}#/history`);
  const listener = jest.fn();
  window.addEventListener("hashchange", listener);
  navigate("#/history");
  expect(listener).toHaveBeenCalled();
  expect(window.location.pathname).toBe("/siebel/app/callcenter/enu");
  expect(window.location.hash).toBe("#/history");
  window.removeEventListener("hashchange", listener);
  window.history.replaceState(null, "", "/");
});

test("prefixes the current Siebel view when a base tag would rewrite a hash href", () => {
  const base = document.createElement("base");
  base.setAttribute("href", "/siebel/");
  document.head.appendChild(base);
  window.history.replaceState(null, "", `${SIEBEL_VIEW}#/setup`);
  try {
    const href = createHashHref("/history");
    const resolved = new URL(href, "http://localhost/siebel/");
    expect(href.startsWith("http://localhost/siebel/app/callcenter/enu")).toBe(true);
    expect(resolved.pathname).toBe("/siebel/app/callcenter/enu");
    expect(resolved.search).toBe("?SWECmd=GotoView&SWEView=BSPRE+Elasticsearch+Recon+View");
    expect(resolved.hash).toBe("#/history");
    expect(resolved.href).not.toContain("/siebel/#");
    expect(new URL("#/history", "http://localhost/siebel/").href).toBe("http://localhost/siebel/#/history");

    const pathname = window.location.pathname;
    const search = window.location.search;
    navigate("/runs/RUN-1042/findings");
    expect(window.location.pathname).toBe(pathname);
    expect(window.location.search).toBe(search);
    expect(window.location.hash).toBe("#/runs/RUN-1042/findings");

    navigate("/compare?baseline=RUN-1041&current=RUN-1042");
    expect(window.location.pathname).toBe(pathname);
    expect(window.location.hash).toBe("#/compare?baseline=RUN-1041&current=RUN-1042");
  } finally {
    base.remove();
    window.history.replaceState(null, "", "/");
  }
});

test("leaves a hash-only href when the page has no base tag", () => {
  document.querySelectorAll("base").forEach((node) => node.remove());
  expect(createHashHref("/setup")).toBe("#/setup");
  expect(createHashHref("#/history")).toBe("#/history");
});
