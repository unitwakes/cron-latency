"""Queue or assigned penalty? Lag-1 autocorrelation of delay, consecutive-slot delay differences,
and created_at spacing. Usage: python3 study/autocorr.py data/2026-12.csv data/2027-01.csv"""
import csv, sys, random, statistics as st
from datetime import datetime
rows = []
for f in sys.argv[1:]:
    for r in csv.DictReader(open(f)):
        if r['attempt'] != '1': continue
        rows.append((datetime.strptime(r['nominal_utc'], '%Y-%m-%dT%H:%MZ'),
                     datetime.strptime(r['created_at'], '%Y-%m-%dT%H:%M:%SZ'), int(r['delay_s'])/60))
rows.sort()
d = [x[2] for x in rows]
def ac(v, k=1):
    m = st.mean(v); num = sum((v[i]-m)*(v[i+k]-m) for i in range(len(v)-k)); return num/sum((x-m)**2 for x in v)
print(f"runs {len(d)}  {rows[0][0]} .. {rows[-1][0]}  median delay {st.median(d):.1f} min, sd {st.pstdev(d):.1f}")
for k in (1, 2, 5, 10, 25, 50, 120):
    print(f"  lag-{k:<3} autocorr {ac(d,k):+.3f}")
random.seed(1); sh = d[:]; random.shuffle(sh); print(f"  shuffled lag-1 {ac(sh):+.3f}")
dd = [d[i+1]-d[i] for i in range(len(d)-1)]
gap = [(rows[i+1][0]-rows[i][0]).total_seconds()/60 for i in range(len(rows)-1)]
a = sorted(abs(x) for x in dd)
print(f"consecutive |delay diff|: median {st.median(a):.1f}, p90 {a[int(.9*len(a))]:.1f}, p99 {a[int(.99*len(a))]:.1f}, max {a[-1]:.1f} min")
print(f"  slot gap: min {min(gap):.0f} median {st.median(gap):.0f} max {max(gap):.0f} min")
print(f"  shuffled |diff| median {st.median(sorted(abs(sh[i+1]-sh[i]) for i in range(len(sh)-1))):.1f}")
for t in (5, 10, 20):
    print(f"  |diff| > {t} min: {sum(x>t for x in a)} of {len(a)}")
cg = [(rows[i+1][1]-rows[i][1]).total_seconds()/60 for i in range(len(rows)-1)]
print(f"created_at spacing: min {min(cg):.2f} median {st.median(cg):.1f} min; closest created pairs (<2 min): {sum(x<2 for x in cg)}")
print(f"overtakes (created earlier than previous slot): {sum(x<0 for x in cg)}")
# biggest jumps
big = sorted(range(len(dd)), key=lambda i: -abs(dd[i]))[:8]
print("largest jumps:")
for i in sorted(big):
    print(f"  {rows[i][0]:%m-%d %H:%M} {d[i]:6.1f} -> {rows[i+1][0]:%H:%M} {d[i+1]:6.1f}  (created gap {cg[i]:.1f} min)")
# spike drain: Dec 29 00-06
print("Dec 29 drain:")
for n, c, x in rows:
    if n.month == 12 and n.day == 28 and n.hour >= 22 or n.month == 12 and n.day == 29 and n.hour < 7:
        print(f"  {n:%d %H:%M} created {c:%H:%M:%S} delay {x:6.1f}")
