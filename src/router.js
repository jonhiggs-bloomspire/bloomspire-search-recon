export function parseHash(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  const [path, queryString] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(queryString || ""));
  if (parts[0] === "history") {
    return { name: "history" };
  }
  if (parts[0] === "summary") {
    return { name: "summary" };
  }
  if (parts[0] === "findings") {
    return { name: "findings" };
  }
  if (parts[0] === "runs" && parts[1] && parts[2] === "findings") {
    return { name: "findings", runId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === "runs" && parts[1]) {
    return { name: "summary", runId: decodeURIComponent(parts[1]) };
  }
  if (parts[0] === "compare") {
    return {
      name: "compare",
      baselineId: query.baseline || "",
      currentId: query.current || "",
    };
  }
  return { name: "setup" };
}

export function hashFor(route) {
  if (!route || route.name === "setup") {
    return "#/setup";
  }
  if (route.name === "history") {
    return "#/history";
  }
  if (route.name === "summary") {
    if (route.runId) {
      return `#/runs/${encodeURIComponent(route.runId)}`;
    }
    return "#/summary";
  }
  if (route.name === "findings") {
    if (route.runId) {
      return `#/runs/${encodeURIComponent(route.runId)}/findings`;
    }
    return "#/findings";
  }
  if (route.name === "compare") {
    const params = new URLSearchParams();
    if (route.baselineId) {
      params.set("baseline", route.baselineId);
    }
    if (route.currentId) {
      params.set("current", route.currentId);
    }
    const query = params.toString();
    return query ? `#/compare?${query}` : "#/compare";
  }
  return "#/setup";
}

export function hashForPath(to) {
  const value = String(to || "").trim();
  if (!value || value === "#") {
    return "#/setup";
  }
  if (value.startsWith("#")) {
    return value;
  }
  if (value.startsWith("/")) {
    return `#${value}`;
  }
  return `#/${value}`;
}

// Siebel Open UI pages include <base href="/siebel/">. A hash-only href such
// as "#/history" resolves against that base and loads /siebel/#/history, which
// leaves the current view. Hash history prefixes the current document URL when
// a base tag is present, so the href is absolute and only the fragment changes.
export function createHashHref(to) {
  const hash = hashForPath(to);
  let prefix = "";
  if (typeof document !== "undefined") {
    const base = document.querySelector("base");
    if (base && base.getAttribute("href") && typeof window !== "undefined" && window.location) {
      const url = window.location.href;
      const hashIndex = url.indexOf("#");
      prefix = hashIndex === -1 ? url : url.slice(0, hashIndex);
    }
  }
  return prefix + hash;
}

export function navigate(to) {
  const next = hashForPath(to);
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  const pathname = window.location.pathname;
  const search = window.location.search;
  window.location.hash = next;
  if (window.location.pathname !== pathname || window.location.search !== search) {
    window.history.replaceState(window.history.state, "", `${pathname}${search}${next}`);
  }
}
