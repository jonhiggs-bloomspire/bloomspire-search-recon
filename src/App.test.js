import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createSeedState } from "./api/fixtures";
import { createMockReconApi } from "./api/mockReconApi";
import { App } from "./App";

const config = { api: "mock", pageSize: 5, siebelAppBase: "" };

async function go(hash) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

test("renders setup, history, a completed summary, and a started run", async () => {
  const user = userEvent.setup();
  const state = createSeedState();
  state.runs.forEach((run) => {
    if (run.status === "running" || run.status === "paused") {
      run.status = "done";
      run.partial = false;
      run.endedAt = run.startedAt;
    }
  });
  const api = createMockReconApi(state);
  window.location.hash = "#/setup";
  render(<App api={api} config={config} />);
  expect(screen.getByRole("heading", { name: "Bloomspire Search Recon" })).toBeInTheDocument();
  expect(screen.getByText("MOCK DATA")).toBeInTheDocument();
  expect(await screen.findByRole("checkbox", { name: "Opportunity (Opportunity)" })).toBeChecked();

  await user.click(screen.getByRole("button", { name: "Start run" }));
  expect(await screen.findByRole("heading", { name: "Run summary" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  expect(screen.getByText(/Partial run/)).toBeInTheDocument();

  await go("#/history");
  expect(await screen.findByRole("link", { name: "RUN-1042" })).toBeInTheDocument();

  await go("#/runs/RUN-1042");
  expect(await screen.findByRole("row", { name: /Overall/ })).toHaveTextContent("262");

  await go("#/runs/RUN-1042/findings");
  expect(await screen.findByRole("link", { name: /1-IND10/ })).toBeInTheDocument();

  await go("#/compare?baseline=RUN-1041&current=RUN-1042");
  expect(await screen.findByRole("table", { name: /Still open/ })).toHaveTextContent("Campus retrofit");
});

function listedRun(id, startedAt) {
  return {
    id,
    status: "done",
    partial: false,
    startedAt,
    endedAt: "3/3/2026 9:00:00 AM",
    startedBy: "A. Okonkwo",
    recordTypes: ["Individual"],
    toleranceSeconds: 5,
    chunksDone: 1,
    chunksTotal: 1,
    lastCheckpoint: "",
    errorMessage: null,
    runConfig: [],
    counts: {
      Individual: { siebel: 1, es: 1, matched: 1, siebelOnly: 0, esOnly: 0, stale: 0 },
    },
  };
}

const UNSORTED_RUNS = [
  listedRun("RUN-OLD", "1/1/2026 8:00:00 AM"),
  listedRun("RUN-NEW", "3/3/2026 8:00:00 AM"),
  listedRun("RUN-MID", "2/2/2026 8:00:00 AM"),
];

function shellApi(listRuns) {
  return {
    listRuns,
    getRun: jest.fn(async (id) => UNSORTED_RUNS.find((run) => run.id === id)),
    getFindings: jest.fn(async () => ({ findings: [], total: 0, page: 1, pageSize: 5 })),
    getSetup: async () => ({ setups: [], source: "table" }),
  };
}

test("Summary and Findings stay clickable and open the newest run", async () => {
  const user = userEvent.setup();
  const listRuns = jest.fn(async () => UNSORTED_RUNS);
  const api = shellApi(listRuns);
  window.location.hash = "#/setup";
  const { unmount } = render(<App api={api} config={config} />);

  const summary = screen.getByRole("link", { name: "Summary" });
  const findings = screen.getByRole("link", { name: "Findings" });
  expect(summary).not.toHaveAttribute("aria-disabled");
  expect(findings).not.toHaveAttribute("aria-disabled");
  expect(summary).not.toHaveClass("bspre-nav-disabled");
  expect(findings).not.toHaveClass("bspre-nav-disabled");

  await user.click(summary);
  expect(await screen.findByText("RUN-NEW")).toBeInTheDocument();
  expect(window.location.hash).toBe("#/runs/RUN-NEW");
  expect(api.getRun).toHaveBeenCalledWith("RUN-NEW");
  expect(api.getRun).not.toHaveBeenCalledWith("RUN-OLD");
  expect(api.getRun).not.toHaveBeenCalledWith("RUN-MID");
  unmount();

  window.location.hash = "#/setup";
  const findingsApi = shellApi(jest.fn(async () => UNSORTED_RUNS));
  render(<App api={findingsApi} config={config} />);
  await user.click(screen.getByRole("link", { name: "Findings" }));
  expect(await screen.findByRole("heading", { name: "Findings" })).toBeInTheDocument();
  expect(screen.getByText(/Run RUN-NEW/)).toBeInTheDocument();
  expect(window.location.hash).toBe("#/runs/RUN-NEW/findings");
  expect(findingsApi.getRun).toHaveBeenCalledWith("RUN-NEW");
  expect(findingsApi.getFindings).toHaveBeenCalledWith("RUN-NEW", expect.any(Object));
});

test("Summary and Findings show how to start a run when there are none", async () => {
  const user = userEvent.setup();
  const getRun = jest.fn();
  const api = {
    listRuns: async () => [],
    getRun,
    getSetup: async () => ({ setups: [], source: "table" }),
  };
  window.location.hash = "#/setup";
  render(<App api={api} config={config} />);

  await user.click(screen.getByRole("link", { name: "Summary" }));
  expect(await screen.findByRole("heading", { name: "Run summary" })).toBeInTheDocument();
  expect(screen.getByText("No runs yet.")).toBeInTheDocument();
  expect(window.location.hash).toBe("#/summary");
  const start = screen.getByRole("link", { name: "Start a run" });
  expect(start.getAttribute("href")).toContain("#/setup");
  await user.click(start);
  expect(await screen.findByRole("heading", { name: "Setup" })).toBeInTheDocument();
  expect(window.location.hash).toBe("#/setup");

  await user.click(screen.getByRole("link", { name: "Findings" }));
  expect(await screen.findByRole("heading", { name: "Findings" })).toBeInTheDocument();
  expect(screen.getByText("No runs yet.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Start a run" })).toBeInTheDocument();
  expect(window.location.hash).toBe("#/findings");
  expect(getRun).not.toHaveBeenCalled();
});
