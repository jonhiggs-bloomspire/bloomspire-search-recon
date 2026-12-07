import { SIEBEL_APP_PATH, SIEBEL_DETAIL_VIEWS, siebelDetailUrl } from "./siebelDetailUrl";

const INDIVIDUAL =
  "/siebel/app/callcenter/enu?SWECmd=GotoView&SWEView=Contact+Details+View+(Detail+tab)&SWERF=1&SWEHo=&SWEBU=1&SWEApplet0=Contact+Form+Applet+-+Child&SWERowId0=1-IND10";

const ENTITY =
  "/siebel/app/callcenter/enu?SWECmd=GotoView&SWEView=Account+Detail+View&SWERF=1&SWEHo=&SWEBU=1&SWEApplet0=Account+Profile+Applet&SWERowId0=1-ENT03";

const OPPORTUNITY =
  "/siebel/app/callcenter/enu?SWECmd=GotoView&SWEView=Opportunity+Detail+-+Contacts+View&SWERF=1&SWEHo=&SWEBU=1&SWEApplet0=Opportunity+Form+Applet+-+Child&SWERowId0=1-OPP07";

test("builds an exact detail URL for each record type", () => {
  expect(SIEBEL_DETAIL_VIEWS.Individual).toEqual({
    view: "Contact Details View (Detail tab)",
    applet: "Contact Form Applet - Child",
  });
  expect(SIEBEL_DETAIL_VIEWS.Entity).toEqual({
    view: "Account Detail View",
    applet: "Account Profile Applet",
  });
  expect(SIEBEL_DETAIL_VIEWS.Opportunity).toEqual({
    view: "Opportunity Detail - Contacts View",
    applet: "Opportunity Form Applet - Child",
  });
  expect(SIEBEL_APP_PATH).toBe("/siebel/app/callcenter/enu");
  expect(siebelDetailUrl("Individual", "1-IND10", "")).toBe(INDIVIDUAL);
  expect(siebelDetailUrl("Entity", "1-ENT03", "")).toBe(ENTITY);
  expect(siebelDetailUrl("Opportunity", "1-OPP07", "")).toBe(OPPORTUNITY);
  expect(INDIVIDUAL).not.toMatch(/[?&]SWEApplet=/);
  expect(INDIVIDUAL).not.toMatch(/[?&]SWERowId=/);
  expect(INDIVIDUAL).not.toMatch(/:\/\//);
});

test("prefixes an app base and trims one trailing slash", () => {
  expect(siebelDetailUrl("Entity", "1-ENT03", "/portal")).toBe(`/portal${ENTITY}`);
  expect(siebelDetailUrl("Entity", "1-ENT03", "/portal/")).toBe(`/portal${ENTITY}`);
  expect(siebelDetailUrl("Individual", "1-IND10", null)).toBe(INDIVIDUAL);
  expect(siebelDetailUrl("Individual", "1-IND10", undefined)).toBe(INDIVIDUAL);
});

test("encodes the row id and trims surrounding spaces", () => {
  const url = siebelDetailUrl("Individual", "1-A B/C&D+E=F?G#H", "");
  expect(url).toBe(
    "/siebel/app/callcenter/enu?SWECmd=GotoView&SWEView=Contact+Details+View+(Detail+tab)&SWERF=1&SWEHo=&SWEBU=1&SWEApplet0=Contact+Form+Applet+-+Child&SWERowId0=1-A+B%2FC%26D%2BE%3DF%3FG%23H"
  );
  expect(siebelDetailUrl("Opportunity", "  1-OPP07  ", "")).toBe(OPPORTUNITY);
});

test("returns null without a known type or id", () => {
  expect(siebelDetailUrl("Other", "1-X", "")).toBeNull();
  expect(siebelDetailUrl("Lead", "1-OPP07", "")).toBeNull();
  expect(siebelDetailUrl("", "1-IND10", "")).toBeNull();
  expect(siebelDetailUrl(undefined, "1-IND10", "")).toBeNull();
  expect(siebelDetailUrl("Entity", "  ", "")).toBeNull();
  expect(siebelDetailUrl("Entity", "", "")).toBeNull();
  expect(siebelDetailUrl("Entity", null, "")).toBeNull();
  expect(siebelDetailUrl("Entity", undefined, "")).toBeNull();
});
