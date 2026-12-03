import { render, screen } from "@testing-library/react";
import { createSiebelReconApi } from "../api/siebelReconApi";
import { CompareScreen } from "./CompareScreen";
import { FindingsDetail } from "./FindingsDetail";
import { RunHistory } from "./RunHistory";
import { RunSummary } from "./RunSummary";
import { SetupScreen } from "./SetupScreen";

function apiReturning(payload, status) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  const fetchImpl = jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => body,
  }));
  return createSiebelReconApi({ siebelBaseUrl: "/siebel/v1.0" }, { fetchImpl });
}

test("setup shows Siebel ERROR text from a 500 response", async () => {
  render(<SetupScreen api={apiReturning({ ERROR: "Setup table is locked." }, 500)} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Setup table is locked.");
});

test("run history shows ERROR returned with HTTP 200", async () => {
  render(<RunHistory api={apiReturning({ ERROR: "Runs could not be read." }, 200)} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Runs could not be read.");
});

test("run summary shows a plain Siebel error body", async () => {
  render(<RunSummary api={apiReturning("The checkpoint file is missing.", 500)} runId="RUN-9" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("The checkpoint file is missing.");
});

test("findings shows ERROR text from the Siebel body", async () => {
  render(
    <FindingsDetail
      api={apiReturning({ body: { ERROR: "Findings are unavailable." } }, 500)}
      runId="RUN-9"
      pageSize={5}
    />
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Findings are unavailable.");
});

test("compare shows the fallback when Siebel returns an empty error", async () => {
  render(<CompareScreen api={apiReturning("", 500)} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Siebel ListRuns failed (500)");
});
