import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";
import { createMockReconApi } from "./api/mockReconApi";
import { RUN_IDS } from "./api/fixtures";

const config = { api: "mock", pageSize: 5, siebelAppBase: "" };
const SIEBEL_PATH = "/siebel/app/callcenter/enu";
const SIEBEL_SEARCH = "?SWECmd=GotoView&SWEView=BSPRE+Elasticsearch+Recon+View";

function installSiebelPage() {
  const base = document.createElement("base");
  base.setAttribute("href", "/siebel/");
  document.head.appendChild(base);
  window.history.replaceState(null, "", `${SIEBEL_PATH}${SIEBEL_SEARCH}#/setup`);
  return base;
}

function expectStaysOnSiebelView() {
  expect(window.location.pathname).toBe(SIEBEL_PATH);
  expect(window.location.search).toBe(SIEBEL_SEARCH);
  expect(window.location.href).not.toContain("/siebel/#");
}

function expectLinkStaysOnSiebelView(link) {
  const href = link.getAttribute("href");
  const resolved = new URL(href, "http://localhost/siebel/");
  expect(resolved.pathname).toBe(SIEBEL_PATH);
  expect(resolved.search).toBe(SIEBEL_SEARCH);
  expect(resolved.hash.startsWith("#/")).toBe(true);
  expect(resolved.href).not.toContain("/siebel/#");
  expect(href).not.toMatch(/^#\//);
  expect(href).not.toMatch(/\/siebel\/#/);
}

afterEach(() => {
  document.querySelectorAll("base").forEach((node) => node.remove());
  window.history.replaceState(null, "", "/");
});

test("tab and run links stay on the Siebel view, including findings and compare params", async () => {
  const user = userEvent.setup();
  installSiebelPage();
  render(<App api={createMockReconApi()} config={config} />);

  const setup = screen.getByRole("link", { name: "Setup" });
  const history = screen.getByRole("link", { name: "Run history" });
  const compare = screen.getByRole("link", { name: "Compare" });
  const summaryTab = screen.getByRole("link", { name: "Summary" });
  const findingsTab = screen.getByRole("link", { name: "Findings" });
  expect(summaryTab).not.toHaveAttribute("aria-disabled");
  expect(findingsTab).not.toHaveAttribute("aria-disabled");
  expect(summaryTab).not.toHaveClass("bspre-nav-disabled");
  expect(findingsTab).not.toHaveClass("bspre-nav-disabled");
  [setup, history, compare, summaryTab, findingsTab].forEach(expectLinkStaysOnSiebelView);

  await user.click(history);
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe("#/history");
  const runLink = await screen.findByRole("link", { name: RUN_IDS.current });
  expectLinkStaysOnSiebelView(runLink);

  await user.click(runLink);
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe(`#/runs/${RUN_IDS.current}`);
  expect(await screen.findByRole("heading", { name: "Run summary" })).toBeInTheDocument();

  const summary = screen.getByRole("link", { name: "Summary" });
  const findings = screen.getByRole("link", { name: "Findings" });
  const viewFindings = screen.getByRole("link", { name: "View findings" });
  const compareRun = screen.getByRole("link", { name: "Compare this run" });
  [summary, findings, viewFindings, compareRun].forEach(expectLinkStaysOnSiebelView);

  await user.click(viewFindings);
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe(`#/runs/${RUN_IDS.current}/findings`);
  expect(await screen.findByRole("heading", { name: "Findings" })).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Compare" }));
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe("#/compare");
  expect(await screen.findByRole("heading", { name: "Compare runs" })).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Baseline run"), RUN_IDS.baseline);
  await user.selectOptions(screen.getByLabelText("Current run"), RUN_IDS.current);
  await user.click(screen.getByRole("button", { name: "Compare" }));
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe(`#/compare?baseline=${RUN_IDS.baseline}&current=${RUN_IDS.current}`);
  expect(await screen.findByRole("table", { name: /Still open/ })).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Summary" }));
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe(`#/runs/${RUN_IDS.current}`);
  await user.click(screen.getByRole("link", { name: "Setup" }));
  expectStaysOnSiebelView();
  expect(window.location.hash).toBe("#/setup");
  expect(await screen.findByRole("heading", { name: "Setup" })).toBeInTheDocument();
});
