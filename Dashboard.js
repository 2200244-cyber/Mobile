import React, { useState, useRef, useReducer, useEffect } from 'react';
import { View, Text, ScrollView, Share } from 'react-native';
import { C, Card, H2, Hint, Err, Field, Btn, Chip, Row, Badge, Label, toast, ask, serif } from './ui';
import * as S from './store';

const DAYS_LABEL = S.DAYN;
export default function Dashboard() {
  const [session, setSession] = useState(null);
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [loginErr, setLoginErr] = useState(''); const [fails, setFails] = useState(0);
  const [tab, setTab] = useState('queue');
  const [, force] = useReducer((x) => x + 1, 0);
  const idle = useRef(null); const active = useRef(false);
  const signOut = (msg) => { S.logout(); active.current = false; clearTimeout(idle.current); setSession(null); setP(''); setLoginErr(msg || ''); };
  const touch = () => { clearTimeout(idle.current); if (active.current) idle.current = setTimeout(() => signOut('You were signed out after 10 minutes of inactivity to protect patient privacy.'), 600000); };
  useEffect(() => () => { clearTimeout(idle.current); S.logout(); }, []);

  const login = async () => {
    if (!u.trim() || !p) return setLoginErr('Enter your username and password.');
    if (fails >= 5) return setLoginErr('Too many attempts. Close and reopen this screen to try again.');
    let a;
    try { a = (await S.login(u.trim().toLowerCase(), p)).user; } catch (err) { setFails(fails + 1); return setLoginErr(err.message); }
    if (!a) return setLoginErr('Staff accounts only.');
    setFails(0); setLoginErr(''); setU(''); setP(''); setSession(a); setTab('queue'); active.current = true; touch();
  };
  const wrap = (c) => <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }} onTouchStart={touch}>{c}</ScrollView>;

  if (!session) return wrap(<Card><H2>Clinic staff sign in</H2><Hint>This area holds confidential patient information. Only authorized clinic staff may sign in.</Hint>
    <Field label="Username" value={u} onChangeText={setU} />
    <Field label="Password" secureTextEntry value={p} onChangeText={setP} />
    <Err>{loginErr}</Err>
    <Btn kind="primary" title="Sign in" onPress={login} style={{ marginTop: 16 }} />
    <Hint>Demo accounts: clinichead or nurse, password 12345678.</Hint></Card>);

  const admin = session.role === 'admin';
  const tabs = [['queue', 'Appointments'], ...(admin ? [['schedule', 'Schedules']] : []), ['records', 'Records'], ...(admin ? [['reports', 'Reports']] : [])];
  return wrap(<>
    <Card><Text style={{ color: C.ink }}>Signed in as {session.name} ({admin ? 'clinic head' : 'nurse or staff'})</Text>
      <Row style={{ marginTop: 10 }}>{tabs.map(([k, l]) => <Chip key={k} label={l} on={tab === k} onPress={() => setTab(k)} />)}<Btn small title="Sign out" onPress={() => signOut('')} /></Row></Card>
    {tab === 'queue' && <Queue admin={admin} session={session} force={force} />}
    {tab === 'schedule' && admin && <Schedules force={force} />}
    {tab === 'records' && <Records />}
    {tab === 'reports' && admin && <Reports />}
  </>);
}

function Queue({ admin, session, force }) {
  const [doc, setDoc] = useState(0); const [when, setWhen] = useState('week');
  const run = (job, msg) => job.then(() => toast(msg)).catch((e) => toast(e.message, false));
  const [edit, setEdit] = useState(null); const [log, setLog] = useState(null);
  const t0 = S.key(new Date()), end = new Date(); end.setDate(end.getDate() + 7);
  const list = S.appts().filter((a) => (!doc || a.doctorId === doc) && (when === 'all' || (when === 'today' ? a.date === t0 : a.date >= t0 && a.date <= S.key(end)))).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const n = (st) => list.filter((a) => a.status === st).length;
  const recs = S.logs();
  return (<>
    <Card><H2>Appointments</H2>
      <Label>Doctor</Label><Row><Chip label="All" on={!doc} onPress={() => setDoc(0)} />{S.DOCS.map((d) => <Chip key={d.id} label={d.name.replace('Dr. ', '')} on={doc === d.id} onPress={() => setDoc(d.id)} />)}</Row>
      <Label>Show</Label><Row><Chip label="Today" on={when === 'today'} onPress={() => setWhen('today')} /><Chip label="Next 7 days" on={when === 'week'} onPress={() => setWhen('week')} /><Chip label="All dates" on={when === 'all'} onPress={() => setWhen('all')} /></Row>
      <Hint>{n('Booked')} waiting, {n('Arrived')} arrived, {n('Done')} done</Hint>
      {admin && <Btn small title="Reset demo data" onPress={() => ask('Erase all demo appointments, logs and shifts?', () => { setEdit(null); setLog(null); run(S.resetAll(), 'Demo data reset.'); })} style={{ marginTop: 10, alignSelf: 'flex-start' }} />}</Card>
    {edit && <EditForm a={edit} onClose={() => { setEdit(null); force(); }} />}
    {log && <LogForm a={log} session={session} onClose={() => { setLog(null); force(); }} />}
    {list.length === 0 && <Hint>No appointments for this filter.</Hint>}
    {list.map((a) => {
      const open = a.status === 'Booked' || a.status === 'Arrived';
      const missing = a.status === 'Done' && !recs.some((r) => r.apptId === a.id || (!r.apptId && r.id === a.pid));
      return (<Card key={a.id}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '700', color: C.ink, fontSize: 16 }}>{a.name}</Text><Badge status={a.status} /></View>
        <Text style={{ color: C.ink }}>{S.fmt(a.date)} at {a.time} · {S.dn(a.doctorId)}</Text>
        <Text style={{ color: C.muted }}>ID {a.pid} · {a.program || 'Employee'}</Text><Text style={{ color: C.ink, marginTop: 4 }}>Reason: {a.reason}</Text>
        <Row style={{ marginTop: 10 }}>
          {open && <Btn small title="Edit" onPress={() => { setLog(null); setEdit(a); }} />}
          {a.status === 'Booked' && <Btn small title="Mark arrived" onPress={() => run(S.updateAppt(a.id, { status: 'Arrived' }), 'Patient marked as arrived.')} />}
          {open && <Btn small kind={a.status === 'Arrived' ? 'gold' : 'ghost'} title="Mark done" onPress={() => { setEdit(null); setLog(a); }} />}
          {missing && <Btn small kind="gold" title="Add missing log" onPress={() => { setEdit(null); setLog(a); }} />}</Row></Card>);
    })}
  </>);
}

function EditForm({ a, onClose }) {
  const [f, setF] = useState({ doc: a.doctorId, date: a.date, time: a.time, status: a.status, reason: a.reason });
  const [errs, setErrs] = useState([]);
  const ok = S.validDate(f.date) && S.validTime(f.time);
  const on = ok ? S.DOCS.filter((x) => S.shiftAt(x.id, f.date, f.time)).map((x) => x.name) : [];
  const save = async () => {
    const er = [];
    if (!S.validDate(f.date)) er.push('Enter a date like 2026-12-15.');
    if (!S.validTime(f.time)) er.push('Enter a time like 09:30.');
    if (f.reason.trim().length < 3) er.push('Enter the reason for the visit.');
    if (ok && f.status !== 'Cancelled') {
      const others = S.appts().filter((x) => x.id !== a.id && x.date === f.date && x.time === f.time && x.status !== 'Cancelled'), sh = S.shiftAt(f.doc, f.date, f.time);
      if (!sh) er.push(`${S.dn(f.doc)} is not on duty at that date and time. Pick another doctor or time.`);
      else if (others.filter((x) => x.doctorId === f.doc).length >= sh.cap) er.push('That time slot is already full for this doctor.');
      if (others.some((x) => x.pid === a.pid)) er.push('This patient already has an appointment at that time.');
    }
    setErrs(er); if (er.length) return;
    try { await S.updateAppt(a.id, { doctorId: f.doc, date: f.date, time: f.time, reason: f.reason.trim(), status: f.status }); } catch (e) { return toast(e.message, false); }
    toast('Appointment updated.'); onClose();
  };
  return (<Card style={{ backgroundColor: C.soft }}><H2>Edit appointment for {a.name} (ID {a.pid})</H2>
    <Label>Doctor</Label><Row>{S.DOCS.map((d) => <Chip key={d.id} label={d.name.replace('Dr. ', '')} on={f.doc === d.id} onPress={() => setF({ ...f, doc: d.id })} />)}</Row>
    <Field label="Date (YYYY-MM-DD)" value={f.date} onChangeText={(v) => setF({ ...f, date: v })} />
    <Field label="Time (HH:MM, 24-hour)" value={f.time} onChangeText={(v) => setF({ ...f, time: v })} />
    <Label>Status</Label><Row>{['Booked', 'Arrived', 'Cancelled'].map((x) => <Chip key={x} label={x} on={f.status === x} onPress={() => setF({ ...f, status: x })} />)}</Row>
    <Field label="Reason for visit" value={f.reason} onChangeText={(v) => setF({ ...f, reason: v })} />
    {ok && <Hint>{on.length ? 'Doctors on duty at that time: ' + on.join(', ') + '.' : 'No doctor is on duty at that date and time.'}</Hint>}
    {errs.map((x, i) => <Err key={i}>{x}</Err>)}
    <Row style={{ marginTop: 14 }}><Btn kind="primary" title="Save changes" onPress={save} /><Btn title="Cancel" onPress={onClose} /></Row></Card>);
}

function LogForm({ a, session, onClose }) {
  const [f, setF] = useState({ comp: a.reason, temp: '', bp: '', pulse: '', wt: '', dx: '', status: 'Completed' });
  const [errs, setErrs] = useState([]); const set = (k) => (v) => setF({ ...f, [k]: v });
  const save = async () => {
    const er = [], t = parseFloat(f.temp), pr = parseInt(f.pulse, 10), m = /^(\d{2,3})\/(\d{2,3})$/.exec(f.bp.trim());
    if (f.comp.trim().length < 3) er.push('Enter the chief complaint.');
    if (!(t >= 34 && t <= 43)) er.push('Temperature must be between 34 and 43 °C.');
    if (!m || +m[1] < 60 || +m[1] > 260 || +m[2] < 30 || +m[2] > 160 || +m[2] >= +m[1]) er.push('Blood pressure must look like 120/80.');
    if (!(pr >= 30 && pr <= 220)) er.push('Pulse must be between 30 and 220 bpm.');
    if (f.wt && !(parseFloat(f.wt) > 0 && parseFloat(f.wt) < 300)) er.push('Weight must be a realistic number in kg.');
    if (f.dx.trim().length < 5) er.push('Enter the diagnosis or notes.');
    setErrs(er); if (er.length) return;
    try { await S.addLog({ apptId: a.id, date: a.status === 'Done' ? a.date : S.key(new Date()), id: a.pid, name: a.name, type: a.type, prog: a.program, complaint: f.comp.trim(), dx: f.dx.trim(), doc: a.doctorId, temp: t.toFixed(1), bp: f.bp.trim(), pulse: pr, wt: f.wt, status: f.status, by: session.name }); } catch (e) { return toast(e.message, false); }
    toast('Marked as done and added to patient records.'); onClose();
  };
  return (<Card style={{ backgroundColor: C.soft }}><H2>{a.status === 'Done' ? 'Add the missing clinic log for ' : 'Complete the clinic log: '}{a.name} (ID {a.pid})</H2>
    <Field label="Chief complaint" value={f.comp} onChangeText={set('comp')} />
    <Field label="Temperature (°C)" keyboardType="decimal-pad" value={f.temp} onChangeText={set('temp')} />
    <Field label="Blood pressure" placeholder="120/80" value={f.bp} onChangeText={set('bp')} />
    <Field label="Pulse (bpm)" keyboardType="number-pad" value={f.pulse} onChangeText={set('pulse')} />
    <Field label="Weight (kg), optional" keyboardType="decimal-pad" value={f.wt} onChangeText={set('wt')} />
    <Field label="Diagnosis and notes" multiline value={f.dx} onChangeText={set('dx')} />
    <Label>Consultation status</Label><Row>{['Completed', 'Follow-up needed', 'Referred to hospital'].map((x) => <Chip key={x} label={x} on={f.status === x} onPress={() => setF({ ...f, status: x })} />)}</Row>
    {errs.map((x, i) => <Err key={i}>{x}</Err>)}
    <Row style={{ marginTop: 14 }}><Btn kind="primary" title="Save and mark done" onPress={save} /><Btn title="Cancel" onPress={onClose} /></Row></Card>);
}

function Schedules({ force }) {
  const [f, setF] = useState({ doc: 1, day: 1, s: '08:00', e: '12:00', cap: '2' }); const [err, setErr] = useState('');
  const rows = [...S.shifts()].sort((a, b) => a.doc - b.doc || a.day - b.day || a.s.localeCompare(b.s));
  const add = async () => {
    const cap = parseInt(f.cap, 10); let er = '';
    if (!S.validTime(f.s) || !S.validTime(f.e)) er = 'Enter start and end times like 08:00.';
    else if (f.e <= f.s) er = 'The end time must be later than the start time.';
    else if (!(cap >= 1 && cap <= 10)) er = 'Capacity must be a number from 1 to 10.';
    else if (S.shifts().some((x) => x.doc === f.doc && x.day === f.day && f.s < x.e && f.e > x.s)) er = `${S.dn(f.doc)} already has a shift that overlaps this time on ${DAYS_LABEL[f.day]}.`;
    setErr(er); if (er) return;
    try { await S.addShift({ doc: f.doc, day: f.day, s: f.s, e: f.e, cap }); toast('Shift added.'); } catch (e) { toast(e.message, false); }
  };
  return (<>
    <Card><H2>Doctor duty schedules</H2>
      <Label>Doctor</Label><Row>{S.DOCS.map((d) => <Chip key={d.id} label={d.name.replace('Dr. ', '')} on={f.doc === d.id} onPress={() => setF({ ...f, doc: d.id })} />)}</Row>
      <Label>Day</Label><Row>{DAYS_LABEL.map((n, i) => <Chip key={n} label={n.slice(0, 3)} on={f.day === i} onPress={() => setF({ ...f, day: i })} />)}</Row>
      <Field label="Start (HH:MM)" value={f.s} onChangeText={(v) => setF({ ...f, s: v })} />
      <Field label="End (HH:MM)" value={f.e} onChangeText={(v) => setF({ ...f, e: v })} />
      <Field label="Patients per 30 min" keyboardType="number-pad" value={f.cap} onChangeText={(v) => setF({ ...f, cap: v })} />
      <Err>{err}</Err><Btn kind="primary" title="Add shift" onPress={add} style={{ marginTop: 14 }} /></Card>
    {rows.length === 0 && <Hint>No shifts yet. Add one above.</Hint>}
    {rows.map((x) => (<Card key={x.id}><Text style={{ fontWeight: '700', color: C.ink }}>{S.dn(x.doc)}</Text><Text style={{ color: C.ink }}>{DAYS_LABEL[x.day]}, {x.s} to {x.e}, {x.cap} per slot</Text>
      <Btn small title="Remove" onPress={() => ask('Remove this shift?', () => S.removeShift(x.id).then(() => toast('Shift removed.')).catch((e) => toast(e.message, false)))} style={{ marginTop: 8, alignSelf: 'flex-start' }} /></Card>))}
  </>);
}

function Records() {
  const [q, setQ] = useState(''); const [t, setT] = useState('');
  const all = S.logs(), qq = q.trim().toLowerCase();
  const list = all.filter((r) => (!t || r.type === t) && (!qq || [r.id, r.name, r.prog || 'employee'].some((v) => String(v).toLowerCase().includes(qq))));
  return (<>
    <Card><H2>Patient records</H2><Hint>Confidential. Only authorized clinic staff may view these records.</Hint>
      <Field label="Search" placeholder="Student ID, name, or program" value={q} onChangeText={setQ} />
      <Label>Patient type</Label><Row><Chip label="Everyone" on={!t} onPress={() => setT('')} /><Chip label="Students" on={t === 'student'} onPress={() => setT('student')} /><Chip label="Employees" on={t === 'employee'} onPress={() => setT('employee')} /></Row>
      <Hint>{list.length} record{list.length === 1 ? '' : 's'} found</Hint></Card>
    {list.length === 0 && <Hint>{all.length ? 'No records match. Check the ID or try part of the name.' : 'No patient records yet. A record is created when an appointment is marked as done.'}</Hint>}
    {list.slice(0, 100).map((r, i) => (<Card key={i}><Text style={{ fontWeight: '700', color: C.ink, fontSize: 16 }}>{r.name}</Text>
      <Text style={{ color: C.muted }}>{S.fmt(r.date)} · ID {r.id} · {r.prog || 'Employee'} · {S.dn(r.doc)}</Text>
      <Text style={{ color: C.ink, marginTop: 4 }}>Complaint: {r.complaint}</Text><Text style={{ color: C.ink }}>Diagnosis: {r.dx}</Text>
      <Text style={{ color: C.muted }}>{r.temp}°C, {r.bp}, {r.pulse} bpm · {r.status}</Text></Card>))}
  </>);
}

function Reports() {
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1); return S.key(d).slice(0, 7); });
  const [m, setM] = useState(months[0]);
  const recs = S.logs().filter((r) => r.date.startsWith(m));
  const tally = (fn) => Object.entries(recs.reduce((o, r) => ((o[fn(r)] = (o[fn(r)] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]);
  const list = (title, rows) => (<Card><H2>{title}</H2>{rows.length === 0 && <Hint>No data this month</Hint>}{rows.map(([k, v]) => <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}><Text style={{ color: C.ink, flex: 1 }}>{k}</Text><Text style={{ fontWeight: '700', color: C.ink }}>{v}</Text></View>)}</Card>);
  const csv = async () => {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Date', 'ID', 'Name', 'Type', 'Program', 'Chief complaint', 'Diagnosis', 'Doctor', 'Temp (C)', 'Blood pressure', 'Pulse', 'Status'].map(q).join(',');
    await Share.share({ title: 'UB Clinic report ' + m, message: [head, ...recs.map((r) => [r.date, r.id, r.name, r.type, r.prog || '', r.complaint, r.dx, S.dn(r.doc), r.temp, r.bp, r.pulse, r.status].map(q).join(','))].join('\r\n') });
  };
  const tile = (n, l) => (<View style={{ flex: 1, minWidth: 100, backgroundColor: C.soft, borderLeftWidth: 5, borderLeftColor: C.gold, borderRadius: 10, padding: 12 }}><Text style={{ fontFamily: serif, fontSize: 26, fontWeight: '700', color: C.maroon }}>{n}</Text><Text style={{ color: C.ink }}>{l}</Text></View>);
  return (<>
    <Card><H2>Monthly consultation report</H2>
      <Row>{months.map((k) => <Chip key={k} label={k} on={m === k} onPress={() => setM(k)} />)}</Row>
      <Btn title="Share report as CSV" onPress={csv} disabled={!recs.length} style={{ marginTop: 14 }} /></Card>
    <Row style={{ marginBottom: 14 }}>{tile(recs.length, 'Total consultations')}{tile(recs.filter((r) => r.type === 'student').length, 'Students')}{tile(recs.filter((r) => r.type === 'employee').length, 'Employees')}</Row>
    {list('By doctor', tally((r) => S.dn(r.doc)))}{list('By program', tally((r) => r.prog || 'Employee'))}{list('Most common diagnoses', tally((r) => r.dx).slice(0, 5))}
  </>);
}
