import { createSiebelReconApi, SIEBEL_SERVICE_NAME, siebelServiceUrl } from "./siebelReconApi";

function responseBody(payload) {
  return typeof payload === "string" ? payload : JSON.stringify(payload ?? null);
}

function httpResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => responseBody(payload),
  };
}

function client(payload, status = 200, config = {}) {
  const calls = [];
  const fetchImpl = jest.fn(async (url, options) => {
    calls.push({ url, options });
    if (payload instanceof Error) {
      throw payload;
    }
    return httpResponse(payload, status);
  });
  const api = createSiebelReconApi(
    {
      siebelBaseUrl: "/siebel/v1.0",
      siebelUsername: "demo-user",
      siebelPassword: "redacted-value",
      ...config,
    },
    { fetchImpl }
  );
  return { api, calls, fetchImpl };
}

function bodyOf(call) {
  return JSON.parse(call.options.body);
}

test("builds a same-origin service URL", () => {
  expect(siebelServiceUrl("/siebel/v1.0/", "ListRuns")).toBe(
    `/siebel/v1.0/service/${encodeURIComponent(SIEBEL_SERVICE_NAME)}/ListRuns`
  );
  expect(siebelServiceUrl("/siebel/v1.0/", "ListRuns")).not.toMatch(/https?:\/\//);
});

test("posts ListRuns with Basic auth and a body wrapper", async () => {
  const { api, calls } = client({ Runs: JSON.stringify([{ id: "RUN-1", errorMessage: "" }]) });
  const runs = await api.listRuns();
  expect(runs[0].errorMessage).toBeNull();
  expect(calls[0].url).toContain("/service/BSPRE%20Elasticsearch%20Recon/ListRuns");
  expect(calls[0].options.method).toBe("POST");
  expect(calls[0].options.credentials).toBe("same-origin");
  expect(bodyOf(calls[0])).toEqual({ body: {} });
  expect(calls[0].options.headers.Authorization).toBe(`Basic ${btoa("demo-user:redacted-value")}`);
  expect(calls[0].url).not.toContain("_search");
});

test("omits Basic auth when no username is configured", async () => {
  const { api, calls } = client({ body: { Runs: [] } }, 200, {
    siebelUsername: "",
    siebelPassword: "",
  });
  expect(await api.listRuns()).toEqual([]);
  expect(calls[0].options.headers.Authorization).toBeUndefined();
});

test("maps start, pause, resume, findings, compare, and export", async () => {
  const run = { id: "RUN-9", errorMessage: null, endedAt: null };
  const responses = [
    { Run: JSON.stringify(run) },
    { Run: run },
    { Run: { ...run, status: "paused" } },
    {
      Findings: JSON.stringify([{ id: "1-IND10", recordType: "Individual", check: "siebel_only" }]),
      Total: "1",
      Page: "1",
      PageSize: "5",
    },
    {
      Compare: JSON.stringify({
        new: [{ id: "1-NEW" }],
        resolved: [{ id: "1-OLD" }],
        stillOpen: [],
      }),
    },
    { Filename: "recon-RUN-9.csv", Csv: "id\r\n1-IND10" },
  ];
  const calls = [];
  const fetchImpl = jest.fn(async (url, options) => {
    calls.push({ url, options });
    return httpResponse(responses.shift());
  });
  const api = createSiebelReconApi(
    { siebelBaseUrl: "/siebel/v1.0", siebelUsername: "demo-user", siebelPassword: "redacted-value" },
    { fetchImpl }
  );

  expect((await api.startRun({ recordTypes: ["Opportunity", "Entity"], options: { toleranceSeconds: 5 } })).id).toBe(
    "RUN-9"
  );
  expect(bodyOf(calls[0]).body).toEqual({
    RecordTypes: "Opportunity,Entity",
    ToleranceSeconds: "5",
  });
  await api.getRun("RUN-9");
  expect(bodyOf(calls[1]).body).toEqual({ RunId: "RUN-9" });
  expect((await api.pauseRun("RUN-9")).status).toBe("paused");
  expect(calls[2].url).toContain("/PauseRun");
  const findings = await api.getFindings("RUN-9", {
    filters: { recordType: "Individual", check: "siebel_only", id: "IND" },
    page: { page: 1, pageSize: 5 },
  });
  expect(findings.total).toBe(1);
  expect(bodyOf(calls[3]).body).toEqual({
    RunId: "RUN-9",
    RecordType: "Individual",
    Check: "siebel_only",
    IdQuery: "IND",
    Page: "1",
    PageSize: "5",
  });
  const compared = await api.compareRuns("RUN-1", "RUN-9");
  expect(compared.newFindings[0].id).toBe("1-NEW");
  expect(compared.resolved[0].id).toBe("1-OLD");
  expect(bodyOf(calls[4]).body).toEqual({ BaselineId: "RUN-1", CurrentId: "RUN-9" });
  const file = await api.exportCsv("RUN-9", { filters: { id: "1-IND10" } });
  expect(file).toEqual({ filename: "recon-RUN-9.csv", csv: "id\r\n1-IND10" });
  expect(calls.every((call) => call.url.includes("/service/") && !call.url.includes(":9200"))).toBe(true);
});

test("loads setup, saves rows, and starts from the active setup", async () => {
  const setups = JSON.stringify([
    {
      recordType: "Individual",
      busComp: "Contact",
      busObj: "BSPRE ES Individual",
      intObj: "BSPRE ES Individual",
      active: true,
      searchSpec: null,
      chunkSize: 500,
      pitKeepAlive: "10m",
      esTypePath: "record_type",
      esTypeValue: "Individual",
      esIdPath: "_id",
      esUpdatedPath: "individual.last_updated",
      siebelNameFields: "First Name,Last Name",
      esNamePaths: "individual.first_name,individual.last_name",
      typeSeq: 1,
    },
  ]);
  const responses = [
    { Setups: setups, Source: "seed" },
    { Setups: setups, Source: "table" },
    {
      Run: JSON.stringify({
        id: "RUN-3",
        errorMessage: null,
        endedAt: null,
        runConfig: [
          {
            recordType: "Individual",
            busComp: "Contact",
            searchSpec: '[Last Name] = "Doe"',
            chunkSize: 3,
            pitKeepAlive: "5m",
            active: true,
            typeSeq: 1,
          },
        ],
      }),
    },
    { Run: JSON.stringify({ id: "RUN-4", runConfig: "[]" }) },
  ];
  const calls = [];
  const fetchImpl = jest.fn(async (url, options) => {
    calls.push({ url, options });
    return httpResponse(responses.shift());
  });
  const api = createSiebelReconApi(
    { siebelBaseUrl: "/siebel/v1.0", siebelUsername: "demo-user", siebelPassword: "redacted-value" },
    { fetchImpl }
  );

  const seeded = await api.getSetup();
  expect(seeded.source).toBe("seed");
  expect(seeded.setups[0].searchSpec).toBe("");
  expect(calls[0].url).toContain("/GetSetup");
  expect(bodyOf(calls[0])).toEqual({ body: {} });

  const row = {
    ...seeded.setups[0],
    searchSpec: '[Last Name] = "Doe"',
    chunkSize: 3,
  };
  const saved = await api.saveSetup([row], { existingBusComps: [] });
  expect(saved.source).toBe("table");
  expect(JSON.parse(bodyOf(calls[1]).body.Setups)[0]).toMatchObject({
    busComp: "Contact",
    searchSpec: '[Last Name] = "Doe"',
    chunkSize: 3,
    pitKeepAlive: "10m",
  });

  const started = await api.startRun({
    options: { toleranceSeconds: 0 },
    setup: [{ busComp: "Contact", searchSpec: '[Last Name] = "Doe"', chunkSize: 3, pitKeepAlive: "5m" }],
  });
  expect(bodyOf(calls[2]).body.RecordTypes).toBeUndefined();
  expect(bodyOf(calls[2]).body.ToleranceSeconds).toBe("0");
  expect(JSON.parse(bodyOf(calls[2]).body.Setup)).toEqual([
    { busComp: "Contact", searchSpec: '[Last Name] = "Doe"', chunkSize: 3, pitKeepAlive: "5m" },
  ]);
  expect(started.runConfig[0].searchSpec).toBe('[Last Name] = "Doe"');
  expect(started.runConfig[0].chunkSize).toBe(3);

  const plain = await api.startRun({});
  expect(plain.id).toBe("RUN-4");
  expect(plain.runConfig).toEqual([]);
  expect(bodyOf(calls[3]).body).toEqual({ ToleranceSeconds: "0" });
  expect(calls.every((call) => !call.url.includes(":9200"))).toBe(true);
});

test("surfaces HTTP failures and Siebel ERROR text", async () => {
  const failed = client({}, 503);
  await expect(failed.api.getRun("RUN-1")).rejects.toThrow("Siebel GetRun failed (503)");
  const errored = client({ ERROR: "The run is locked." });
  await expect(errored.api.resumeRun("RUN-1")).rejects.toThrow("The run is locked.");
  const wrapped = client({ body: { ERROR: "Checkpoint write failed." } });
  await expect(wrapped.api.listRuns()).rejects.toThrow("Checkpoint write failed.");
  const plain = client("Method ListRuns is not allowed.", 500);
  await expect(plain.api.listRuns()).rejects.toThrow("Method ListRuns is not allowed.");
  const jsonError = client(JSON.stringify({ ERROR: "The run is locked." }), 500);
  await expect(jsonError.api.pauseRun("RUN-1")).rejects.toThrow("The run is locked.");
  const empty = client("", 500);
  await expect(empty.api.getSetup()).rejects.toThrow("Siebel GetSetup failed (500)");
  const dropped = client(new Error("socket closed"));
  await expect(dropped.api.listRuns()).rejects.toThrow(/could not be reached/);
});
