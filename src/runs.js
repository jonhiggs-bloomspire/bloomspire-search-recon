import { parseSiebelDateTime } from "./dates";

function startMillis(run) {
  if (!run) {
    return 0;
  }
  try {
    const parsed = parseSiebelDateTime(run.startedAt);
    return parsed ? parsed.getTime() : 0;
  } catch (unused) {
    return 0;
  }
}

// Latest start clock time wins. Equal times use the greater run id.
export function newestRun(runs) {
  if (!Array.isArray(runs) || runs.length === 0) {
    return null;
  }
  let best = null;
  runs.forEach((run) => {
    if (!run || !run.id) {
      return;
    }
    if (!best) {
      best = run;
      return;
    }
    const delta = startMillis(run) - startMillis(best);
    if (delta > 0) {
      best = run;
      return;
    }
    if (delta === 0 && String(run.id).localeCompare(String(best.id)) > 0) {
      best = run;
    }
  });
  return best;
}
