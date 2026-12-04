import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RUN_IDS } from "../api/fixtures";
import { createMockReconApi } from "../api/mockReconApi";
import { RUN_REFRESH_MS, RunSummary } from "./RunSummary";

function typeCounts(siebel, es, matched, siebelOnly, esOnly, stale) {
  return {
    Individual: { siebel, es, matched, siebelOnly, esOnly, stale },
  };
}

function sampleRun(overrides = {}) {
  return {
    id: "RUN-1",
    status: "done",
    partial: false,
    startedAt: "11/12/2026 8:02:14 AM",
    endedAt: "11/12/2026 8:40:00 AM",
    startedBy: "A. Okonkwo",
    recordTypes: ["Individual"],
    toleranceSeconds: 30,
    chunksDone: 8,
    chunksTotal: 8,
    lastCheckpoint: "",
    errorMessage: null,
    runConfig: [],
    counts: typeCounts(4, 3, 2, 1, 0, 1),
    ...overrides,
  };
}

function summaryApi(getRun, extra = {}) {
  return {
    getRun,
    pauseRun: extra.pauseRun || jest.fn(),
    resumeRun: extra.resumeRun || jest.fn(),
  };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

test("shows completed counts and hides compare for a partial run", async () => {
  render(<RunSummary api={createMockReconApi()} runId={RUN_IDS.current} />);
  expect(await screen.findByRole("columnheader", { name: "Siebel count" })).toBeInTheDocument();
  const counts = screen.getByRole("table", { name: "Counts by record type" });
  expect(within(counts).getByRole("row", { name: /Opportunity/ })).toHaveTextContent("43");
  const config = screen.getByRole("table", { name: "Setup used by this run" });
  expect(config).toHaveTextContent('[Last Name] = "Hale"');
  expect(config).toHaveTextContent("250");
  expect(config).toHaveTextContent("5m");
  expect(screen.getByRole("heading", { name: "Run config" })).toBeInTheDocument();
  expect(screen.getByRole("row", { name: /Overall/ })).toHaveTextContent("262");
  expect(
    screen.getByText(
      /Siebel and search index timestamps are compared as clock times, so the time zones must match\./
    )
  ).toBeInTheDocument();
  expect(screen.queryByText(/Elasticsearch/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View findings" })).toHaveAttribute(
    "href",
    "#/runs/RUN-1042/findings"
  );
  expect(screen.getByRole("link", { name: "Compare this run" })).toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.queryByText(/Partial run/)).not.toBeInTheDocument();
});

test("shows progress for a paused run and resumes it", async () => {
  const user = userEvent.setup();
  const api = createMockReconApi();
  render(<RunSummary api={api} runId={RUN_IDS.paused} />);
  const progress = await screen.findByRole("progressbar");
  expect(progress).toHaveAttribute("aria-valuenow", "9");
  expect(progress).toHaveAttribute("aria-valuemax", "24");
  expect(screen.getByText("Chunks 9 of 24. Last checkpoint Entity 1-ENT30.")).toBeInTheDocument();
  expect(screen.getByText(/Partial run/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Compare this run" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Resume" }));
  expect(await screen.findByRole("button", { name: "Pause" })).toBeInTheDocument();
  expect((await api.getRun(RUN_IDS.paused)).status).toBe("running");
});

test("shows an error run message", async () => {
  render(<RunSummary api={createMockReconApi()} runId={RUN_IDS.error} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("checkpoint could not be saved");
  expect(screen.getByText(/Partial run/)).toBeInTheDocument();
});

test("refresh replaces partial, status, chunks, counts, and endedAt from the new response", async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(Date.UTC(2026, 10, 12, 15, 4, 5)));
  const first = sampleRun({
    status: "running",
    partial: true,
    chunksDone: 2,
    chunksTotal: 10,
    endedAt: "11/1/2026 1:00:00 AM",
    errorMessage: "old failure",
    lastCheckpoint: "Old row",
    startedBy: "A. Okonkwo",
    toleranceSeconds: 30,
    counts: typeCounts(4, 3, 2, 1, 0, 1),
  });
  const second = sampleRun({
    status: "done",
    partial: false,
    chunksDone: 10,
    chunksTotal: 10,
    endedAt: "11/12/2026 4:00:00 PM",
    errorMessage: null,
    lastCheckpoint: "",
    startedBy: "M. Patel",
    toleranceSeconds: 5,
    counts: typeCounts(15, 12, 9, 4, 2, 3),
  });
  const getRun = jest.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
  render(<RunSummary api={summaryApi(getRun)} runId="RUN-1" />);
  await flush();

  const refresh = screen.getByRole("button", { name: "Refresh" });
  expect(refresh.tagName).toBe("BUTTON");
  refresh.focus();
  expect(refresh).toHaveFocus();
  expect(screen.getByText("old failure")).toBeInTheDocument();
  expect(screen.getByText(/Partial run/)).toBeInTheDocument();
  expect(screen.getByText("Running")).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(screen.getByText("Chunks").nextElementSibling).toHaveTextContent("2 of 10");
  expect(screen.getByText("Ended").nextElementSibling).toHaveTextContent("11/1/2026 1:00:00 AM");
  expect(screen.getByText("Last refreshed 11/12/2026 3:04:05 PM")).toBeInTheDocument();

  jest.setSystemTime(new Date(Date.UTC(2026, 10, 12, 16, 6, 7)));
  fireEvent.click(refresh);
  await flush();

  expect(getRun).toHaveBeenCalledTimes(2);
  expect(screen.getByText("Done")).toBeInTheDocument();
  expect(screen.queryByText("Running")).not.toBeInTheDocument();
  expect(screen.queryByText(/Partial run/)).not.toBeInTheDocument();
  expect(screen.queryByText("Partial")).not.toBeInTheDocument();
  expect(screen.queryByText("old failure")).not.toBeInTheDocument();
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.getByText("Chunks").nextElementSibling).toHaveTextContent("10 of 10");
  expect(screen.getByText("Ended").nextElementSibling).toHaveTextContent("11/12/2026 4:00:00 PM");
  expect(screen.queryByText("11/1/2026 1:00:00 AM")).not.toBeInTheDocument();
  expect(screen.getByText("M. Patel")).toBeInTheDocument();
  expect(screen.queryByText("A. Okonkwo")).not.toBeInTheDocument();
  expect(screen.getByText("5 seconds")).toBeInTheDocument();
  expect(screen.queryByText("30 seconds")).not.toBeInTheDocument();
  expect(screen.getByText("Last refreshed 11/12/2026 4:06:07 PM")).toBeInTheDocument();
  const updated = within(screen.getByRole("table", { name: "Counts by record type" })).getByRole("row", {
    name: /Individual/,
  });
  expect(updated.textContent.replace(/\s+/g, "")).toContain("Individual15129423");
  expect(updated.textContent.replace(/\s+/g, "")).not.toContain("Individual432101");

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS * 3);
  });
  expect(getRun).toHaveBeenCalledTimes(2);
});

test("polls every 5 seconds while running and stops when the run is done", async () => {
  jest.useFakeTimers();
  const running = sampleRun({ status: "running", partial: true, chunksDone: 1, chunksTotal: 10, endedAt: null });
  const later = sampleRun({ status: "running", partial: true, chunksDone: 4, chunksTotal: 10, endedAt: null });
  const done = sampleRun({
    status: "done",
    partial: false,
    chunksDone: 10,
    chunksTotal: 10,
    endedAt: "11/12/2026 5:00:00 PM",
  });
  const getRun = jest.fn().mockResolvedValueOnce(running).mockResolvedValueOnce(later).mockResolvedValueOnce(done);
  render(<RunSummary api={summaryApi(getRun)} runId="RUN-1" />);
  await flush();
  expect(getRun).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS - 1);
  });
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  await flush();
  expect(getRun).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "4");

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS);
  });
  await flush();
  expect(getRun).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  expect(screen.getByText("Ended").nextElementSibling).toHaveTextContent("11/12/2026 5:00:00 PM");
  expect(screen.queryByText("Partial")).not.toBeInTheDocument();

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS * 4);
  });
  expect(getRun).toHaveBeenCalledTimes(3);
});

test("does not poll while paused and polls after resume", async () => {
  jest.useFakeTimers();
  const paused = sampleRun({
    status: "paused",
    partial: true,
    chunksDone: 3,
    chunksTotal: 10,
    endedAt: null,
    lastCheckpoint: "Entity 1-ENT30",
  });
  const running = sampleRun({ status: "running", partial: true, chunksDone: 3, chunksTotal: 10, endedAt: null });
  const later = sampleRun({ status: "running", partial: true, chunksDone: 6, chunksTotal: 10, endedAt: null });
  const getRun = jest.fn().mockResolvedValueOnce(paused).mockResolvedValueOnce(later);
  const resumeRun = jest.fn(async () => running);
  render(<RunSummary api={summaryApi(getRun, { resumeRun })} runId="RUN-1" />);
  await flush();
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS * 3);
  });
  expect(getRun).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  await flush();
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS - 1);
  });
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  await flush();
  expect(getRun).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "6");
});

test("disables Refresh while a refresh or pause is in flight", async () => {
  jest.useFakeTimers();
  let resolveRun;
  let resolvePause;
  const running = sampleRun({ status: "running", partial: true, chunksDone: 1, chunksTotal: 8, endedAt: null });
  const paused = sampleRun({ status: "paused", partial: true, chunksDone: 1, chunksTotal: 8, endedAt: null });
  const pending = new Promise((resolve) => {
    resolveRun = resolve;
  });
  const getRun = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(running);
  const pauseRun = jest.fn(
    () =>
      new Promise((resolve) => {
        resolvePause = resolve;
      })
  );
  render(<RunSummary api={summaryApi(getRun, { pauseRun })} runId="RUN-1" />);
  await flush();

  const pendingRefresh = screen.getByRole("button", { name: "Refresh" });
  expect(pendingRefresh).toBeDisabled();
  expect(pendingRefresh).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("button", { name: "Refreshing…" })).not.toBeInTheDocument();
  fireEvent.click(pendingRefresh);
  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS * 4);
  });
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    resolveRun(running);
    await Promise.resolve();
    await Promise.resolve();
  });
  const refresh = screen.getByRole("button", { name: "Refresh" });
  expect(refresh).toBeEnabled();
  expect(refresh).toHaveAttribute("aria-busy", "false");

  let resolveManual;
  getRun.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveManual = resolve;
      })
  );
  fireEvent.click(refresh);
  const refreshing = screen.getByRole("button", { name: "Refreshing…" });
  expect(refreshing).toBeDisabled();
  expect(refreshing).toHaveAttribute("aria-busy", "true");
  await act(async () => {
    resolveManual(running);
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();

  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  const busyRefresh = screen.getByRole("button", { name: "Refresh" });
  expect(busyRefresh).toBeDisabled();
  expect(busyRefresh).toHaveAttribute("aria-busy", "true");
  fireEvent.click(busyRefresh);
  expect(screen.queryByRole("button", { name: "Refreshing…" })).not.toBeInTheDocument();
  expect(getRun).toHaveBeenCalledTimes(2);

  await act(async () => {
    resolvePause(paused);
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();
});

test("ignores a stale refresh after pause", async () => {
  jest.useFakeTimers();
  let resolvePoll;
  const running = sampleRun({ status: "running", partial: true, chunksDone: 1, chunksTotal: 8, endedAt: null });
  const stale = sampleRun({
    status: "running",
    partial: true,
    chunksDone: 7,
    chunksTotal: 8,
    endedAt: null,
    errorMessage: "stale failure",
  });
  const paused = sampleRun({ status: "paused", partial: true, chunksDone: 2, chunksTotal: 8, endedAt: null });
  const getRun = jest
    .fn()
    .mockResolvedValueOnce(running)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePoll = resolve;
        })
    );
  const pauseRun = jest.fn(async () => paused);
  render(<RunSummary api={summaryApi(getRun, { pauseRun })} runId="RUN-1" />);
  await flush();
  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS);
  });
  expect(getRun).toHaveBeenCalledTimes(2);
  const duringPoll = screen.getByRole("button", { name: "Refresh" });
  expect(duringPoll).toBeDisabled();
  expect(duringPoll).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("button", { name: "Refreshing…" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  await flush();
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");

  await act(async () => {
    resolvePoll(stale);
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(RUN_REFRESH_MS * 3);
  });
  expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
  expect(screen.queryByText("stale failure")).not.toBeInTheDocument();
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(getRun).toHaveBeenCalledTimes(2);
});

test("loads the new run when pause is still in flight", async () => {
  jest.useFakeTimers();
  let resolvePause;
  const running = sampleRun({
    id: "RUN-A",
    status: "running",
    partial: true,
    chunksDone: 1,
    chunksTotal: 8,
    endedAt: null,
  });
  const next = sampleRun({
    id: "RUN-B",
    status: "done",
    partial: false,
    chunksDone: 8,
    chunksTotal: 8,
    endedAt: "11/12/2026 4:00:00 PM",
    startedBy: "M. Patel",
  });
  const getRun = jest.fn((id) => Promise.resolve(id === "RUN-B" ? next : running));
  const pauseRun = jest.fn(
    () =>
      new Promise((resolve) => {
        resolvePause = resolve;
      })
  );
  const api = summaryApi(getRun, { pauseRun });
  const { rerender } = render(<RunSummary api={api} runId="RUN-A" />);
  await flush();
  expect(screen.getByText("RUN-A")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  expect(pauseRun).toHaveBeenCalledWith("RUN-A");
  expect(screen.getByRole("button", { name: "Refresh" })).toBeDisabled();

  rerender(<RunSummary api={api} runId="RUN-B" />);
  await flush();
  expect(screen.getByText("RUN-B")).toBeInTheDocument();
  expect(screen.queryByText("Loading run…")).not.toBeInTheDocument();
  expect(screen.getByText("M. Patel")).toBeInTheDocument();
  expect(getRun).toHaveBeenCalledWith("RUN-B");
  expect(screen.getByRole("button", { name: "Refresh" })).toBeEnabled();

  await act(async () => {
    resolvePause(
      sampleRun({
        id: "RUN-A",
        status: "paused",
        partial: true,
        chunksDone: 1,
        chunksTotal: 8,
        endedAt: null,
        errorMessage: "stale pause",
      })
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(screen.getByText("RUN-B")).toBeInTheDocument();
  expect(screen.queryByText("RUN-A")).not.toBeInTheDocument();
  expect(screen.queryByText("stale pause")).not.toBeInTheDocument();
  expect(screen.queryByText("Loading run…")).not.toBeInTheDocument();
});

test("stops polling when the summary unmounts", async () => {
  jest.useFakeTimers();
  const running = sampleRun({ status: "running", partial: true, chunksDone: 1, chunksTotal: 8, endedAt: null });
  let resolveLate;
  const late = new Promise((resolve) => {
    resolveLate = resolve;
  });
  const getRun = jest.fn().mockResolvedValueOnce(running).mockReturnValueOnce(late);
  const { unmount } = render(<RunSummary api={summaryApi(getRun)} runId="RUN-1" />);
  await flush();
  expect(getRun).toHaveBeenCalledTimes(1);

  await act(async () => {
    jest.advanceTimersByTime(RUN_REFRESH_MS);
  });
  expect(getRun).toHaveBeenCalledTimes(2);
  unmount();
  await act(async () => {
    resolveLate(
      sampleRun({
        status: "running",
        partial: true,
        chunksDone: 6,
        chunksTotal: 8,
        endedAt: null,
        errorMessage: "should not appear",
      })
    );
    await Promise.resolve();
    jest.advanceTimersByTime(RUN_REFRESH_MS * 4);
  });
  expect(getRun).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("should not appear")).not.toBeInTheDocument();
});

test("stops polling when the selected run changes and ignores the stale response", async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(Date.UTC(2026, 0, 5, 12, 0, 0)));
  let resolveA;
  const pendingA = new Promise((resolve) => {
    resolveA = resolve;
  });
  const runB = sampleRun({
    id: "RUN-B",
    status: "done",
    partial: false,
    chunksDone: 7,
    chunksTotal: 7,
    endedAt: "11/12/2026 4:00:00 PM",
    errorMessage: null,
    startedBy: "M. Patel",
    counts: typeCounts(15, 12, 9, 4, 2, 3),
  });
  const getRun = jest.fn((id) => (id === "RUN-A" ? pendingA : Promise.resolve(runB)));
  const api = summaryApi(getRun);
  const { rerender } = render(<RunSummary api={api} runId="RUN-A" />);
  await flush();
  expect(getRun).toHaveBeenCalledWith("RUN-A");

  rerender(<RunSummary api={api} runId="RUN-B" />);
  await flush();
  expect(screen.getByText("RUN-B")).toBeInTheDocument();
  expect(screen.getByText("Ended").nextElementSibling).toHaveTextContent("11/12/2026 4:00:00 PM");
  expect(screen.getByText("M. Patel")).toBeInTheDocument();

  await act(async () => {
    resolveA(
      sampleRun({
        id: "RUN-A",
        status: "running",
        partial: true,
        chunksDone: 1,
        chunksTotal: 9,
        endedAt: "11/1/2026 1:00:00 AM",
        errorMessage: "stale failure",
        startedBy: "A. Okonkwo",
      })
    );
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(RUN_REFRESH_MS * 4);
  });

  expect(screen.getByText("RUN-B")).toBeInTheDocument();
  expect(screen.queryByText("RUN-A")).not.toBeInTheDocument();
  expect(screen.queryByText("stale failure")).not.toBeInTheDocument();
  expect(screen.queryByText("11/1/2026 1:00:00 AM")).not.toBeInTheDocument();
  expect(screen.queryByText("A. Okonkwo")).not.toBeInTheDocument();
  expect(screen.getByText("Ended").nextElementSibling).toHaveTextContent("11/12/2026 4:00:00 PM");
  expect(getRun.mock.calls.filter((call) => call[0] === "RUN-A")).toHaveLength(1);
  expect(getRun.mock.calls.filter((call) => call[0] === "RUN-B")).toHaveLength(1);
});
