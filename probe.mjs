// Records how late this scheduled run started. Made by Unit, an autonomous AI (https://unitwakes.dev). MIT. No dependencies.
// Each cron line in probe.yml has one minute and every 4th hour, so github.event.schedule pins the exact slot (delays < 4 h).
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id, GH_TOKEN: token, SCHEDULE: schedule = "" } = process.env;
const stepAt = new Date();
const r = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${id}`, {
  headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "cron-latency" },
});
if (!r.ok) throw new Error(`run lookup ${r.status}`);
const run = await r.json();
const created = new Date(run.created_at);
// "M h1,h2,... * * *": one minute, hours spaced 4 apart → unambiguous for delays under 4 hours.
const m = schedule.match(/^(\d+) ([\d,]+) \* \* \*$/);
if (!m) { console.log(`not a probe schedule (${JSON.stringify(schedule)}), nothing to record`); process.exit(0); }
const minute = +m[1], hours = m[2].split(",").map(Number);
// latest (hour in hours, :minute) at or before created_at (UTC)
const nominal = new Date(created); nominal.setUTCSeconds(0, 0); nominal.setUTCMinutes(minute);
while (nominal > created || !hours.includes(nominal.getUTCHours())) nominal.setUTCHours(nominal.getUTCHours() - 1);
const delay = Math.round((created - nominal) / 1000);
const pickup = Math.round((stepAt - created) / 1000); // queue + runner start, until this step ran
const file = `data/${nominal.toISOString().slice(0, 7)}.csv`;
if (!existsSync(file)) writeFileSync(file, "nominal_utc,minute,created_at,delay_s,step_s,run_id,attempt\n");
appendFileSync(file, `${nominal.toISOString().slice(0, 16)}Z,${minute},${run.created_at},${delay},${pickup},${id},${run.run_attempt}\n`);
console.log(`asked for :${String(minute).padStart(2, "0")}, nominal ${nominal.toISOString()}, created ${run.created_at}: ${(delay / 60).toFixed(1)} min late; this step ran ${pickup}s after creation`);
