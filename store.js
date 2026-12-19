
let storage = null;
try { storage = require('@react-native-async-storage/async-storage').default; } catch (e) { /* memory only */ }
const K = { appts: 'ubclinic_appointments_v1', profiles: 'ubclinic_profiles_v1', logs: 'ubclinic_logs_v1', shifts: 'ubclinic_shifts_v1' };

export const ID_RE = /^\d{7}$/;                 // Student ID and Employee ID: exactly 7 digits
export const PASSWORD = 'student123';           // demo: every patient shares it
export const STAFF = { clinichead: { role: 'admin', name: 'Clinic head' }, nurse: { role: 'nurse', name: 'School nurse' } };
export const STAFF_PASSWORD = '12345678';
export const DOCS = [
  { id: 1, name: 'Dr. Maria Reyes', spec: 'General physician' },
  { id: 2, name: 'Dr. Paolo Santos', spec: 'General physician' },
  { id: 3, name: 'Dr. Liza Cruz', spec: 'Dentist' },
];
export const dn = (id) => (DOCS.find((d) => d.id == id) || {}).name || '';
export const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
export const key = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
export const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const fmt = (k) => { const d = parseKey(k); return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };
export const short = (k) => { const d = parseKey(k); return { wd: DAYN[d.getDay()].slice(0, 3), md: MON[d.getMonth()] + ' ' + d.getDate() }; };
export const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && key(parseKey(s)) === s;
export const validTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hhmm = (m) => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const weekday = (d) => { while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; };
export const SAMPLES = [
  ['1234501', 'Ana Villanueva', 'student', 'BS Information Technology'], ['1234502', 'Marco Dizon', 'student', 'BS Nursing'],
  ['1234503', 'Bea Santiago', 'student', 'BS Education'], ['1234504', 'Carlo Mendoza', 'student', 'BS Engineering'],
  ['1234505', 'Dana Ramos', 'student', 'BS Business Administration'], ['1234506', 'Ethan Lim', 'student', 'BS Information Technology'],
  ['1234507', 'Faith Aquino', 'student', 'BS Nursing'], ['1234508', 'Gio Bautista', 'student', 'BS Education'],
  ['1234509', 'Jules Castillo', 'student', 'BS Engineering'], ['7654301', 'Mrs. Helen Garcia', 'employee', null],
  ['7654302', 'Mr. Ramon Torres', 'employee', null], ['7654303', 'Ms. Irene Navarro', 'employee', null],
];

let data = { appts: [], profiles: {}, logs: [], shifts: [] };
let sid = 1;
function seedShifts() {
  const out = [];
  DOCS.forEach((d) => (d.id === 1 ? [1, 2, 3, 4, 5] : d.id === 2 ? [1, 3, 5] : [2, 4]).forEach((day) =>
    out.push({ id: sid++, doc: d.id, day, s: d.id === 2 ? '13:00' : '08:00', e: d.id === 2 ? '17:00' : '12:00', cap: 2 })));
  return out;
}
function seedAppts() {
  const d1 = weekday(new Date()), d2 = new Date(d1); d2.setDate(d2.getDate() + 1); weekday(d2);
  return [
    { id: 'sample1', pid: '1234501', name: 'Ana Villanueva', type: 'student', program: 'BS Information Technology', doctorId: 1, doctor: 'Dr. Maria Reyes', date: key(d1), time: '10:00', reason: 'Headache since morning', status: 'Booked', createdAt: Date.now() },
    { id: 'sample2', pid: '7654301', name: 'Mrs. Helen Garcia', type: 'employee', program: null, doctorId: 1, doctor: 'Dr. Maria Reyes', date: key(d2), time: '09:30', reason: 'Blood pressure check', status: 'Booked', createdAt: Date.now() },
  ];
}
const persist = (k) => { if (storage) storage.setItem(K[k], JSON.stringify(data[k])).catch(() => {}); };
export const ready = (async () => {
  for (const k of Object.keys(K)) {
    try { const raw = storage && (await storage.getItem(K[k])); if (raw) data[k] = JSON.parse(raw); else data[k] = null; } catch (e) { data[k] = null; }
  }
  if (!data.appts) { data.appts = seedAppts(); persist('appts'); }
  if (!data.shifts) { data.shifts = seedShifts(); persist('shifts'); }
  if (!data.profiles) data.profiles = {};
  if (!data.logs) data.logs = [];
  sid = data.shifts.reduce((m, s) => Math.max(m, s.id), 0) + 1;
})();

export const appts = () => data.appts;
export const logs = () => data.logs;
export const shifts = () => data.shifts;
export const newId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const updateAppt = (id, patch) => { const i = data.appts.findIndex((x) => x.id === id); if (i < 0) return null; data.appts[i] = { ...data.appts[i], ...patch }; persist('appts'); return data.appts[i]; };
export const addLog = (r) => { data.logs.unshift(r); persist('logs'); };
export const saveProfile = (pid, p) => {
  data.profiles[pid] = p; persist('profiles');
  data.appts = data.appts.map((a) => (a.pid === pid && (a.status === 'Booked' || a.status === 'Arrived') ? { ...a, name: p.name, type: p.type, program: p.program } : a)); persist('appts');
};
export const profileOf = (pid) => { const s = data.profiles[pid]; if (s && s.name) return s; const x = SAMPLES.find((a) => a[0] === pid); return x ? { name: x[1], type: x[2], program: x[3] } : null; };
export const addShift = (s) => { data.shifts.push({ id: sid++, ...s }); persist('shifts'); };
export const removeShift = (id) => { data.shifts = data.shifts.filter((s) => s.id !== id); persist('shifts'); };
export const resetAll = () => { data = { appts: seedAppts(), profiles: {}, logs: [], shifts: seedShifts() }; Object.keys(K).forEach(persist); };
export const shiftAt = (doc, date, time) => { const wd = parseKey(date).getDay(); return data.shifts.find((s) => s.doc == doc && s.day === wd && time >= s.s && time < s.e); };

const LEAVE = key(plusDays(2)) + '|1';    // demo: Dr. Reyes is on leave in two days
export function scheduleFor(date) {
  const wd = parseKey(date).getDay();
  return DOCS.map((d) => {
    const sh = data.shifts.filter((s) => s.doc === d.id && s.day === wd).sort((a, b) => a.s.localeCompare(b.s));
    if (!sh.length) return null;
    const slots = [];
    sh.forEach((s) => { for (let m = toMin(s.s); m < toMin(s.e); m += 30) { const t = hhmm(m); const taken = data.appts.filter((a) => a.doctorId === d.id && a.date === date && a.time === t && a.status !== 'Cancelled').length; slots.push({ time: t, left: Math.max(0, s.cap - taken) }); } });
    return { ...d, hours: sh.map((s) => s.s + ' to ' + s.e).join(', '), leave: date + '|' + d.id === LEAVE ? 'On leave' : null, slots };
  }).filter(Boolean);
}
export function bookAppt(b) {
  if (data.appts.some((a) => a.pid === b.pid && a.date === b.date && a.time === b.time && a.status !== 'Cancelled')) throw new Error('You already have an appointment at this time.');
  const day = scheduleFor(b.date).find((x) => x.id === b.doctorId), s = day && day.slots.find((x) => x.time === b.time);
  if (!day || day.leave) throw new Error('This doctor is not on duty at that time.');
  if (!s || s.left < 1) throw new Error('That time just filled up. Please pick another.');
  const a = { id: newId(), pid: b.pid, name: b.patient, type: b.type, program: b.program, doctorId: b.doctorId, doctor: day.name, date: b.date, time: b.time, reason: b.reason, status: 'Booked', createdAt: Date.now() };
  data.appts.push(a); persist('appts'); return a;
}
export const cancelAppt = (id) => updateAppt(id, { status: 'Cancelled' });
