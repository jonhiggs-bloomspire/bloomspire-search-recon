import { newestRun } from "./runs";

test("picks the newest start time and the greater id when times match", () => {
  expect(newestRun(null)).toBeNull();
  expect(newestRun([])).toBeNull();
  const runs = [
    { id: "RUN-1", startedAt: "1/2/2026 1:00:00 AM" },
    { id: "RUN-3", startedAt: "1/2/2026 1:00:00 AM" },
    { id: "RUN-2", startedAt: "1/1/2026 1:00:00 AM" },
    { id: "", startedAt: "6/1/2026 1:00:00 AM" },
  ];
  expect(newestRun(runs).id).toBe("RUN-3");
  expect(
    newestRun([
      { id: "RUN-9", startedAt: "not a date" },
      { id: "RUN-1", startedAt: "2/2/2026 3:00:00 PM" },
    ]).id
  ).toBe("RUN-1");
});
