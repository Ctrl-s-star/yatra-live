import React, { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useAuth } from '../auth';
import { C, radius } from '../theme';

export default function AuthScreen() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isReg = mode === 'register';

  async function submit() {
    setError(null);
    if (!email.trim() || !password) return setError('Enter your email and password');
    if (isReg) {
      if (name.trim().length < 2) return setError('Please enter your full name');
      if (password.length < 6) return setError('Password must be at least 6 characters');
      if (password !== confirm) return setError('Passwords do not match');
    }
    setBusy(true);
    try {
      if (isReg) await register({ name, email, phone: phone || undefined, password });
      else await login(email, password);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.blue }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.brand}>
          <View style={s.logo}><Text style={s.logoText}>Y</Text></View>
          <Text style={s.title}>Yatra Live</Text>
          <Text style={s.sub}>Live local buses, Danda ⇄ Narayanghat</Text>
        </View>

        <View style={s.card}>
          <View style={s.tabs}>
            {(['login', 'register'] as const).map((m) => (
              <Pressable key={m} onPress={() => { setMode(m); setError(null); }} style={[s.tab, mode === m && s.tabOn]}>
                <Text style={[s.tabText, mode === m && s.tabTextOn]}>{m === 'login' ? 'Log in' : 'Register'}</Text>
              </Pressable>
            ))}
          </View>

          {isReg && <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" />}
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          {isReg && <Field label="Mobile (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="98XXXXXXXX" />}
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={isReg ? 'new-password' : 'current-password'} />
          {isReg && <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry onSubmitEditing={submit} />}

          {error && <Text style={s.error} accessibilityRole="alert">{error}</Text>}

          <Pressable style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }]} onPress={submit} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>{isReg ? 'Create account' : 'Log in'}</Text>}
          </Pressable>

          <Pressable onPress={() => { setMode(isReg ? 'login' : 'register'); setError(null); }}>
            <Text style={s.switch}>{isReg ? 'Already have an account? Log in' : 'New here? Create an account'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, ...props }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor="#98A1B2" accessibilityLabel={label} {...props} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, justifyContent: 'center', padding: 20, maxWidth: 480, width: '100%', alignSelf: 'center' },
  brand: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 64, height: 64, borderRadius: 18, backgroundColor: C.crimson, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  logoText: { color: '#fff', fontSize: 34, fontWeight: '800' },
  title: { color: '#fff', fontSize: 30, fontWeight: '800' },
  sub: { color: '#C9D6F2', fontSize: 15, marginTop: 4 },
  card: { backgroundColor: C.card, borderRadius: radius + 4, padding: 20 },
  tabs: { flexDirection: 'row', backgroundColor: C.bg, borderRadius: 12, padding: 4, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  tabText: { color: C.muted, fontWeight: '600', fontSize: 15 },
  tabTextOn: { color: C.blue },
  label: { color: C.ink, fontWeight: '600', marginBottom: 6, fontSize: 14 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, backgroundColor: '#FBFCFE' },
  error: { color: C.late, backgroundColor: C.lateBg, padding: 10, borderRadius: 8, marginBottom: 12, fontSize: 14 },
  btn: { backgroundColor: C.crimson, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 4 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  switch: { color: C.blue, textAlign: 'center', marginTop: 16, fontWeight: '600' },
});
