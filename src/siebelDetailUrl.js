export const SIEBEL_APP_PATH = "/siebel/app/callcenter/enu";

/**
 * Detail view and applet for record types whose Siebel view is known.
 * Other record types have no link until a view is configured for them.
 */
export const SIEBEL_DETAIL_VIEWS = {
  Individual: {
    view: "Contact Details View (Detail tab)",
    applet: "Contact Form Applet - Child",
  },
  Entity: {
    view: "Account Detail View",
    applet: "Account Profile Applet",
  },
  Opportunity: {
    view: "Opportunity Detail - Contacts View",
    applet: "Opportunity Form Applet - Child",
  },
};

// Spaces become "+". Other reserved characters stay percent-encoded.
function encodeSiebelQueryValue(value) {
  return encodeURIComponent(value).replace(/%20/g, "+");
}

/**
 * Same-origin Open UI link for a Siebel row. appBase is a path or origin
 * prefix from BSPRE_SIEBEL_APP_BASE. Leave it empty when Siebel serves the page.
 */
export function siebelDetailUrl(recordType, rowId, appBase) {
  const spec = SIEBEL_DETAIL_VIEWS[recordType];
  const id = rowId == null ? "" : String(rowId).trim();
  if (!spec || !id) {
    return null;
  }
  const prefix = appBase == null ? "" : String(appBase).replace(/\/$/, "");
  const query = [
    "SWECmd=GotoView",
    `SWEView=${encodeSiebelQueryValue(spec.view)}`,
    "SWERF=1",
    "SWEHo=",
    "SWEBU=1",
    `SWEApplet0=${encodeSiebelQueryValue(spec.applet)}`,
    `SWERowId0=${encodeSiebelQueryValue(id)}`,
  ].join("&");
  return `${prefix}${SIEBEL_APP_PATH}?${query}`;
}
