// Change this to your computer's IP address (run ipconfig).
export const API_URL = 'http://192.168.1.10:3000';

export const ID_RE = /^\d{7}$/;                 // Student ID and Employee ID: exactly 7 digits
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
let data = { appts: [], logs: [], shifts: [] };
let token = null;
const listeners = new Set();
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
async function call(name, body) {
  const sent = token;
  let res, out;
  try {
    res = await fetch(API_URL + '/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body || {}) });
    out = await res.json();
  } catch (e) { throw new Error('Cannot reach the clinic server.'); }
  if (!res.ok) throw new Error(out.error);
  if (name !== 'login' && sent !== token) return out;
  data = out.data; listeners.forEach((f) => f());
  return out;
}
export const login = async (id, password) => { const out = await call('login', { id, password }); token = out.token; return out; };
export const logout = () => { token = null; data = { appts: [], logs: [], shifts: [] }; };
setInterval(() => { if (token) call('data').catch(() => {}); }, 5000);

export const appts = () => data.appts;
export const logs = () => data.logs;
export const shifts = () => data.shifts;
export const updateAppt = (id, patch) => call('update', { id, patch });
export const addLog = (r) => call('log', r);
export const saveProfile = (p) => call('profile', p);
export const addShift = (s) => call('addShift', s);
export const removeShift = (id) => call('removeShift', { id });
export const resetAll = () => call('reset');
export const bookAppt = (b) => call('book', b);
export const cancelAppt = (id) => call('cancel', { id });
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
