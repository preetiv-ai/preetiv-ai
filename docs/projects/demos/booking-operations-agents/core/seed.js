// Two clinics, six staff and a part-full fortnight for an invented business (see business.js). Same result every time.
import { BUSINESSES } from './business.js';
export const TZ = 'Pacific/Auckland';
export const NOW = '2027-02-17 10:00';           // a Wednesday

export const PEOPLE = BUSINESSES.vet.people;
// [booking for pet, service, staff, start, status]
// [patient, staff, start, status]. The service of each comes from business.js.
const FIXED = [
  [1, 2, '2027-02-19 14:00', 'booked'],      // 1 Friday
  [2, 3, '2027-02-18 11:00', 'booked'],      // 2 tomorrow
  [3, 1, '2027-02-24 09:00', 'booked'],      // 3 over $150
  [4, 3, '2027-02-23 15:30', 'booked'],      // 4 the second person in customer 3's family
  [5, 4, '2027-02-17 16:00', 'booked'],      // 5 today: half back
  [6, 5, '2027-02-26 10:30', 'booked'],      // 6 next Friday
  [8, 5, '2027-02-22 13:00', 'booked'],      // 7
  [9, 1, '2027-02-17 11:00', 'booked'],      // 8 in an hour: too late to move
  [10, 6, '2027-02-16 09:30', 'no_show'],    // 9 missed yesterday
  [11, 2, '2027-01-20 10:00', 'no_show'],    // 10
  [11, 2, '2027-02-10 10:00', 'no_show'],    // 11
];
const lit = s => s === null ? 'null' : typeof s === 'number' ? String(s) : `'${String(s).replace(/'/g, "''")}'`;
const rows = (t, c, a) => `insert into ${t} (${c}) values ${a.map(r => `(${r.map(lit)})`).join(',')};`;
const iso = d => d.toISOString().slice(0, 10);

export function seedSQL({ busy = 0.6, days = 24, practiceClock = true, from = '2027-01-18', business = 'vet' } = {}) {
  const B = BUSINESSES[business]; if (!B) throw new Error(`no business called ${business}`);
  const SERVICES = B.services, STAFF = B.staff;
  let n = 7; const rnd = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
  const out = [`set time zone '${TZ}';`, practiceClock ? `update clock set at = '${NOW}';` : '', rows('desk', 'business', [[business]])];
  out.push(rows('clinics', 'id,name', [[1, 'Ponsonby'], [2, 'Takapuna']]), rows('services', 'id,name,minutes,price_cents,room_kind', SERVICES),
    rows('staff', 'id,name,clinic_id', STAFF.map(s => s.slice(0, 3))), rows('staff_services', 'staff_id,service_id', STAFF.flatMap(s => s[3].map(v => [s[0], v]))),
    rows('rooms', 'id,name,clinic_id,kind', B.rooms));
  const people = [...B.people, ...B.fill.map(p => [business === 'vet' ? `Owner of ${p}` : p, [[p, B.fillKind(rnd())]]])]; let pet = 0;
  out.push(rows('customers', 'id,name', people.map((p, i) => [i + 1, p[0]])), rows('pets', 'id,customer_id,name,kind', people.flatMap((p, i) => p[1].map(x => [++pet, i + 1, ...x]))));
  const shifts = [], start = new Date(from + 'T00:00Z'), total = days + 30;
  for (let d = 0; d < total; d++) { const day = new Date(start.getTime() + d * 864e5); if (day.getUTCDay() % 6 === 0) continue;
    for (const s of STAFF) { shifts.push([s[0], `${iso(day)} 09:00`, `${iso(day)} 12:30`], [s[0], `${iso(day)} 13:00`, `${iso(day)} 17:00`]); } }
  out.push(rows('shifts', 'staff_id,starts,ends', shifts));
  const put = (pet, svc, staff, at, status) => `insert into bookings (pet_id,service_id,staff_id,room_id,starts,ends,status) select ${pet},v.id,${staff},
    (select m.id from rooms m join staff s on s.clinic_id=m.clinic_id where s.id=${staff} and m.kind=v.room_kind and not exists (select 1 from bookings b where b.room_id=m.id and b.status in ('held','booked','arrived') and b.starts < ${lit(at)}::timestamptz + make_interval(mins=>v.minutes) and b.ends > ${lit(at)}) order by m.id limit 1),
    ${lit(at)}, ${lit(at)}::timestamptz + make_interval(mins=>v.minutes), '${status}' from services v where v.id='${svc}';`;
  if (practiceClock) {
    FIXED.forEach(([p, staff, at, status], i) => out.push(put(p, B.visits[i], staff, at, status)));
    const mins = Object.fromEntries(SERVICES.map(s => [s[0], s[2]])), taken = new Set();
    FIXED.forEach(([, staff, at], i) => { for (let m = 0; m < mins[B.visits[i]]; m += 30) taken.add(staff + at.slice(0, 11) + hhmm(toMin(at.slice(11)) + m)); });
    const used = {};           // how many pets are busy at each half hour
    for (const [staff, a, b] of shifts) { const day = a.slice(0, 11); if (day < '2027-02-17' || day > '2027-03-03') continue;
      const full = staff === 1 && day.startsWith('2027-02-18') || staff === 4 && day.startsWith('2027-02-19') || staff === 2 && day.startsWith('2027-02-18');
      for (let m = toMin(a.slice(11)); m < toMin(b.slice(11)); m += 30) { const k = staff + day + hhmm(m);
        const go = rnd() < busy || full; if (!go || taken.has(k)) continue;
        // Half-hour visits, a different pet for each person at any one time, so no pet is in two places.
        const at = day + hhmm(m); used[at] = (used[at] ?? 0) + 1;
        out.push(put(12 + (m / 30 * 7 + Number(day.slice(8)) * 3 + used[at]) % 30, STAFF[staff - 1][3].includes(B.short[0]) ? B.short[0] : B.short[1], staff, at, at < '2027-02-17 10:00' ? 'arrived' : 'booked')); } }
    out.push(`insert into ledger (booking_id,kind,cents,key) select b.id,'payment',v.price_cents,'pay:'||b.id from bookings b join services v on v.id=b.service_id;`,
      // Practice customers should not all get a reminder the moment the demo opens.
      `insert into messages (customer_id,direction,agent,body,key,at) select p.customer_id,'out','noshow','Reminder: '||p.name||' is due '||when_text(b.starts)||'. Reply if you need to move or cancel.','remind:'||b.id||':'||extract(epoch from b.starts)::bigint, app_now()-interval '4 days' from bookings b join pets p on p.id=b.pet_id where b.status='booked' and b.starts <= app_now()+interval '24 hours';`);
  }
  return out.join('\n');
}
export const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
