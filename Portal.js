import React, { useState, useRef, useMemo, useReducer, useEffect } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { C, Card, H2, Hint, Field, Btn, Chip, Row, Badge, Label, toast, ask } from './ui';
import * as S from './store';

const PROGRAMS = ['BS Information Technology', 'BS Nursing', 'BS Education', 'BS Business Administration', 'BS Engineering'];

export default function Portal() {
  const [stage, setStage] = useState('login');          // login | profile | app
  const [editing, setEditing] = useState(false);
  const [pid, setPid] = useState(''); const [pass, setPass] = useState('');
  const [e, setE] = useState({});
  const [fails, setFails] = useState(0);
  const [curPid, setCurPid] = useState(null); const [user, setUser] = useState(null);
  const [f, setF] = useState({ name: '', type: 'student', program: '' });
  const [date, setDate] = useState(S.key(new Date()));
  const [pick, setPick] = useState(null); const [reason, setReason] = useState('');
  const [, force] = useReducer((x) => x + 1, 0);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return S.key(d); }), []);
  const idle = useRef(null); const active = useRef(false);

  const signOut = (msg) => { S.logout(); active.current = false; clearTimeout(idle.current); setStage('login'); setUser(null); setCurPid(null); setPick(null); setReason(''); setPass(''); setE({ pass: msg || '' }); };
  const touch = () => { clearTimeout(idle.current); if (active.current) idle.current = setTimeout(() => signOut('You were signed out after 10 minutes of inactivity.'), 600000); };
  useEffect(() => () => { clearTimeout(idle.current); S.logout(); }, []);

  const enter = (p, id) => { setUser({ pid: id, ...p }); setStage('app'); setEditing(false); active.current = true; touch(); };
  const login = async () => {
    const errs = { pid: S.ID_RE.test(pid.trim()) ? '' : 'ID must be exactly 7 digits, numbers only.', pass: pass ? '' : 'Enter your password.' };
    setE(errs); if (errs.pid || errs.pass) return;
    if (fails >= 5) return setE({ pass: 'Too many attempts. Close and reopen this screen to try again.' });
    const id = pid.trim(); let p;
    try { p = (await S.login(id, pass)).profile; } catch (err) { setFails(fails + 1); return setE({ pass: err.message }); }
    setFails(0); setPid(''); setPass(''); setE({}); setCurPid(id);
    if (p) enter(p, id); else { setF({ name: '', type: 'student', program: '' }); setStage('profile'); active.current = true; touch(); }
  };
  const startEdit = () => { setF({ name: user.name, type: user.type, program: user.program || '' }); setE({}); setEditing(true); setStage('profile'); };
  const saveProfile = async () => {
    const name = f.name.trim().replace(/\s+/g, ' ');
    if (name.length < 5 || name.split(' ').length < 2 || !/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ .,'’-]*$/.test(name)) return setE({ name: 'Enter your full name (first and last name), using letters only.' });
    const p = { name, type: f.type, program: f.program.trim().slice(0, 60) || null };
    try { await S.saveProfile(p); } catch (err) { return toast(err.message, false); }
    enter(p, curPid); toast('Profile saved.');
  };

  const book = async () => {
    if (reason.trim().length < 3) return setE({ reason: 'Tell the clinic briefly why you are coming.' });
    try { await S.bookAppt({ pid: user.pid, patient: user.name, type: user.type, program: user.program, doctorId: pick.doctorId, date, time: pick.time, reason: reason.trim() }); toast('Booked. See you at the clinic.'); setReason(''); setPick(null); setE({}); }
    catch (err) { toast(err.message, false); setPick(null); }
    force();
  };
  const cancel = (id) => ask('Cancel this appointment?', async () => { try { await S.cancelAppt(id); toast('Appointment cancelled.'); } catch (err) { toast(err.message, false); } });

  const wrap = (children) => <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }} onTouchStart={touch}>{children}</ScrollView>;

  if (stage === 'login') return wrap(
    <Card><H2>Sign in</H2><Hint>For University of Batangas students and employees.</Hint>
      <Field label="Student ID or Employee ID" placeholder="1234567" keyboardType="number-pad" maxLength={7} value={pid} onChangeText={setPid} error={e.pid} />
      <Field label="Password" secureTextEntry value={pass} onChangeText={setPass} error={e.pass} />
      <Btn kind="primary" title="Sign in" onPress={login} style={{ marginTop: 16 }} />
      <Hint>Demo: ID 1234501 (student) or 7654301 (employee), password student123. Any other 7-digit ID can sign in and set up a profile.</Hint></Card>);

  if (stage === 'profile') return wrap(
    <Card><H2>{editing ? 'Edit your name' : 'Complete your profile'}</H2><Hint>{editing ? '' : 'Tell the clinic who you are. You only do this once for ID ' + curPid + '.'}</Hint>
      <Field label="Full name" placeholder="Juan Dela Cruz" autoCapitalize="words" value={f.name} onChangeText={(v) => setF({ ...f, name: v })} error={e.name} />
      <Label>I am a</Label><Row><Chip label="Student" on={f.type === 'student'} onPress={() => setF({ ...f, type: 'student' })} /><Chip label="Employee" on={f.type === 'employee'} onPress={() => setF({ ...f, type: 'employee' })} /></Row>
      <Field label={f.type === 'student' ? 'Program or course (optional)' : 'Department (optional)'} placeholder="BS Information Technology" value={f.program} onChangeText={(v) => setF({ ...f, program: v })} />
      {f.type === 'student' && <Row style={{ marginTop: 8 }}>{PROGRAMS.map((p) => <Chip key={p} label={p.replace('BS ', '')} on={f.program === p} onPress={() => setF({ ...f, program: p })} />)}</Row>}
      <Btn kind="primary" title="Save and continue" onPress={saveProfile} style={{ marginTop: 16 }} />
      {editing && <Btn title="Cancel" onPress={() => { setStage('app'); setEditing(false); }} style={{ marginTop: 8 }} />}
      <Btn title="Sign out" onPress={() => signOut('')} style={{ marginTop: 8 }} /></Card>);

  const list = S.scheduleFor(date);
  const mine = S.appts().filter((a) => a.pid === user.pid).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return wrap(<>
    <Card><H2>Welcome, {user.name}</H2><Hint>{(user.type === 'student' ? 'Student' : 'Employee') + (user.program ? ', ' + user.program : '') + ', ID ' + user.pid}</Hint>
      <Row style={{ marginTop: 12 }}><Btn small title="Edit name" onPress={startEdit} /><Btn small title="Sign out" onPress={() => signOut('')} /></Row></Card>
    <Card><H2>My appointments</H2>
      {mine.length === 0 && <Hint>No appointments yet. Pick a time below.</Hint>}
      {mine.map((a) => (<View key={a.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
        <View style={{ flex: 1 }}><Text style={{ fontWeight: '700', color: C.ink }}>{a.doctor}</Text><Text style={{ color: C.ink }}>{S.fmt(a.date)} at {a.time}</Text><Badge status={a.status} /></View>
        {a.status === 'Booked' && <Btn small title="Cancel" onPress={() => cancel(a.id)} />}</View>))}</Card>
    <Card><H2>Pick a day and time</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
        {days.map((k) => { const d = S.short(k); return <Chip key={k} label={d.md} sub={d.wd} on={k === date} onPress={() => { setDate(k); setPick(null); }} />; })}</ScrollView>
      {list.length === 0 && <Hint style={{ marginTop: 12 }}>No doctors are on duty this day. Try another date.</Hint>}
      {list.map((d) => (<View key={d.id} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, marginTop: 12, backgroundColor: d.leave ? C.soft : 'transparent' }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: C.ink }}>{d.name}</Text><Hint style={{ marginBottom: 8 }}>{d.spec}, on duty {d.hours}</Hint>
        {d.leave ? <Text style={{ color: C.err, fontWeight: '700' }}>{d.name} is unavailable on this day ({d.leave}). Please choose another doctor or date.</Text> :
          <Row>{d.slots.map((x) => <Chip key={x.time} label={x.time} sub={x.left ? x.left + ' open' : 'Full'} disabled={!x.left} on={!!pick && pick.doctorId === d.id && pick.time === x.time} onPress={() => { setPick({ doctorId: d.id, doctor: d.name, time: x.time }); setE({}); }} />)}</Row>}</View>))}
      {pick && (<View style={{ backgroundColor: C.soft, borderRadius: 10, padding: 14, marginTop: 16 }}>
        <Text style={{ fontWeight: '700', color: C.ink }}>{pick.doctor}, {S.DAYN[S.parseKey(date).getDay()]}, {S.fmt(date)} at {pick.time}</Text>
        <Field label="Reason for visit" multiline placeholder="Example: headache since this morning" value={reason} onChangeText={setReason} error={e.reason} />
        <Btn kind="primary" title="Book appointment" onPress={book} style={{ marginTop: 12 }} /></View>)}</Card>
  </>);
}
