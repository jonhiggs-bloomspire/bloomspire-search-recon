import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMockReconApi } from "../api/mockReconApi";
import { RunHistory } from "./RunHistory";

function historyRun(overrides = {}) {
  return {
    id: "RUN-9",
    status: "running",
    partial: true,
    startedAt: "11/12/2026 8:02:14 AM",
    endedAt: null,
    startedBy: "A. Okonkwo",
    recordTypes: ["Individual"],
    counts: {
      Individual: { siebel: 1, es: 1, matched: 0, siebelOnly: 2, esOnly: 0, stale: 1 },
    },
    ...overrides,
  };
}

test("renders seeded runs with status, owner, and per-type counts", async () => {
  render(<RunHistory api={createMockReconApi()} />);
  expect(await screen.findByRole("link", { name: "RUN-1042" })).toHaveAttribute("href", "#/runs/RUN-1042");
  expect(screen.getAllByText("A. Okonkwo").length).toBeGreaterThan(0);
  expect(screen.getByText("Paused")).toBeInTheDocument();
  expect(screen.getByText("Running")).toBeInTheDocument();
  expect(screen.getByText("Error")).toBeInTheDocument();
  expect(screen.getAllByText("Done").length).toBeGreaterThan(1);
  const row = screen.getByRole("row", { name: /RUN-1043/ });
  expect(row).toHaveTextContent("M. Patel");
  expect(row).toHaveTextContent("Partial");
});

test("pauses a running row and refreshes that row from the run list", async () => {
  const user = userEvent.setup();
  const running = historyRun();
  const pausedRow = historyRun({
    status: "paused",
    endedAt: "11/12/2026 9:10:00 AM",
    counts: {
      Individual: { siebel: 3, es: 3, matched: 0, siebelOnly: 5, esOnly: 1, stale: 0 },
    },
  });
  const pauseRun = jest.fn(async () => historyRun({ status: "paused" }));
  const listRuns = jest.fn().mockResolvedValueOnce([running]).mockResolvedValueOnce([pausedRow]);
  render(<RunHistory api={{ listRuns, pauseRun, resumeRun: jest.fn() }} />);

  const pause = await screen.findByRole("button", { name: "Pause RUN-9" });
  expect(pause.tagName).toBe("BUTTON");
  pause.focus();
  expect(pause).toHaveFocus();
  await user.click(pause);

  expect(pauseRun).toHaveBeenCalledWith("RUN-9");
  expect(listRuns).toHaveBeenCalledTimes(2);
  expect(await screen.findByRole("button", { name: "Resume RUN-9" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Pause RUN-9" })).not.toBeInTheDocument();
  expect(screen.getByText("Paused")).toBeInTheDocument();
  expect(screen.getByText("11/12/2026 9:10:00 AM")).toBeInTheDocument();
  const row = screen.getByRole("row", { name: /RUN-9/ });
  expect(row).toHaveTextContent("Individual findings 6");
  expect(row).not.toHaveTextContent("Individual findings 3");
});

test("resumes a paused row and shows a pause error", async () => {
  const user = userEvent.setup();
  const paused = historyRun({ id: "RUN-8", status: "paused" });
  const running = historyRun({
    id: "RUN-8",
    status: "running",
    endedAt: "11/12/2026 9:20:00 AM",
  });
  const resumeRun = jest.fn(async () => historyRun({ id: "RUN-8", status: "running" }));
  const listRuns = jest.fn().mockResolvedValueOnce([paused]).mockResolvedValueOnce([running]);
  const { rerender } = render(<RunHistory api={{ listRuns, pauseRun: jest.fn(), resumeRun }} />);

  await user.click(await screen.findByRole("button", { name: "Resume RUN-8" }));
  expect(resumeRun).toHaveBeenCalledWith("RUN-8");
  expect(listRuns).toHaveBeenCalledTimes(2);
  expect(await screen.findByRole("button", { name: "Pause RUN-8" })).toBeInTheDocument();
  expect(screen.getByText("Running")).toBeInTheDocument();
  expect(screen.getByText("11/12/2026 9:20:00 AM")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Resume RUN-8" })).not.toBeInTheDocument();

  const failingPause = jest.fn(async () => {
    throw new Error("Only a running run can be paused.");
  });
  const failingList = jest.fn(async () => [running]);
  rerender(<RunHistory api={{ listRuns: failingList, pauseRun: failingPause, resumeRun: jest.fn() }} />);
  await user.click(await screen.findByRole("button", { name: "Pause RUN-8" }));
  expect(failingPause).toHaveBeenCalledWith("RUN-8");
  expect(await screen.findByRole("alert")).toHaveTextContent("Only a running run can be paused.");
  expect(screen.getByRole("button", { name: "Pause RUN-8" })).toBeEnabled();
  expect(failingList).toHaveBeenCalledTimes(1);
});

test("does not offer pause or resume for done and error rows", async () => {
  render(
    <RunHistory
      api={{
        listRuns: async () => [
          historyRun({ id: "RUN-1", status: "done", partial: false, endedAt: "11/10/2026 9:00:00 AM" }),
          historyRun({ id: "RUN-2", status: "error", endedAt: "11/6/2026 10:30:00 AM" }),
        ],
      }}
    />
  );
  expect(await screen.findByRole("link", { name: "RUN-1" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Pause/ })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Resume/ })).not.toBeInTheDocument();
});

test("shows an empty state and a load error", async () => {
  const { rerender } = render(<RunHistory api={{ listRuns: async () => [] }} />);
  expect(await screen.findByText("No runs yet.")).toBeInTheDocument();
  rerender(
    <RunHistory
      api={{
        listRuns: async () => {
          throw new Error("list failed");
        },
      }}
    />
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("list failed");
});
