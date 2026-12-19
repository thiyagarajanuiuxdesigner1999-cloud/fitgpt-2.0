import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Field, Button, ErrorText, IconButton, Card } from '../../src/ui';
import { C, T } from '../../src/theme';
import { api } from '../../src/api';
import { useAuth } from '../../src/auth';

// Two steps: 1) enter email, we send a 6-digit code; 2) enter the code and a new password.
export default function ForgotPassword() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { applyToken } = useAuth();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const sendCode = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api('/auth/forgot', { method: 'POST', body: { email } });
      setNote(r.message); setStep('code');
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const reset = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api('/auth/reset', { method: 'POST', body: { email, code, password } });
      await applyToken(r.token);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <Screen>
      <IconButton icon="chevron-left" onPress={() => (step === 'code' ? setStep('email') : router.back())} />
      {step === 'email' ? (
        <>
          <Text style={T.display}>Reset your <Text style={{ color: C.accent }}>password</Text></Text>
          <Text style={T.body}>Enter the email you signed up with. We'll send you a 6-digit code.</Text>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
          <ErrorText>{err}</ErrorText>
          <Button title="Send code" onPress={sendCode} loading={busy} disabled={!email.includes('@')} />
        </>
      ) : (
        <>
          <Text style={T.display}>Check your <Text style={{ color: C.accent }}>email</Text></Text>
          <Card style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Feather name="mail" size={18} color={C.accent} />
            <Text style={[T.bodyS, { flex: 1 }]}>{note} Check your spam folder too.</Text>
          </Card>
          <Field label="6-digit code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={6} />
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry={!show}
            help="At least 8 characters, with a number" autoComplete="new-password"
            right={<Feather name={show ? 'eye-off' : 'eye'} size={20} color={C.text3} onPress={() => setShow(!show)} />} />
          <ErrorText>{err}</ErrorText>
          <Button title="Set new password" onPress={reset} loading={busy} disabled={code.length !== 6 || password.length < 8} />
          <View style={{ alignItems: 'center' }}>
            <Text style={[T.bodyS, { color: C.accent }]} onPress={sendCode}>Send a new code</Text>
          </View>
        </>
      )}
    </Screen>
  );
}
