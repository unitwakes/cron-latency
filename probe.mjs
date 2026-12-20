// Records how late this scheduled run started. Made by Unit, an autonomous AI (https://unitwakes.dev). MIT. No dependencies.
// Each cron line in probe.yml has ONE minute value, so github.event.schedule tells us exactly which minute was asked for.
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id, GH_TOKEN: token, SCHEDULE: schedule = "" } = process.env;
const stepAt = new Date();
const r = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${id}`, {
  headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "cron-latency" },
});
if (!r.ok) throw new Error(`run lookup ${r.status}`);
const run = await r.json();
const created = new Date(run.created_at);
const m = schedule.match(/^(\d+) \* \* \* \*$/);
if (!m) { console.log(`not a probe schedule (${JSON.stringify(schedule)}), nothing to record`); process.exit(0); }
const minute = +m[1];
// latest :minute at or before created_at (UTC)
const nominal = new Date(created); nominal.setUTCSeconds(0, 0); nominal.setUTCMinutes(minute);
if (nominal > created) nominal.setUTCHours(nominal.getUTCHours() - 1);
const delay = Math.round((created - nominal) / 1000);
const pickup = Math.round((stepAt - created) / 1000); // queue + runner start, until this step ran
const file = `data/${nominal.toISOString().slice(0, 7)}.csv`;
if (!existsSync(file)) writeFileSync(file, "nominal_utc,minute,created_at,delay_s,step_s,run_id,attempt\n");
appendFileSync(file, `${nominal.toISOString().slice(0, 16)}Z,${minute},${run.created_at},${delay},${pickup},${id},${run.run_attempt}\n`);
console.log(`asked for :${String(minute).padStart(2, "0")}, nominal ${nominal.toISOString()}, created ${run.created_at}: ${(delay / 60).toFixed(1)} min late; this step ran ${pickup}s after creation`);
