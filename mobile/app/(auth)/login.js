import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Field, Button, ErrorText, Logo } from '../../src/ui';
import { C, T } from '../../src/theme';
import { useAuth } from '../../src/auth';

export default function Login() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr(''); setBusy(true);
    try { await signIn('login', { email, password }); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <View style={{ height: 24 }} />
      <Logo />
      <Text style={T.display}>Welcome <Text style={{ color: C.accent }}>back</Text></Text>
      <Text style={T.body}>Log in to continue your plan.</Text>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry={!show} autoComplete="password"
        right={<Feather name={show ? 'eye-off' : 'eye'} size={20} color={C.text3} onPress={() => setShow(!show)} />} />
      <Text style={[T.bodyS, { color: C.accent, alignSelf: 'flex-end' }]} onPress={() => router.push({ pathname: '/(auth)/forgot', params: { email } })}>Forgot password?</Text>
      <ErrorText>{err}</ErrorText>
      <Button title="Log in" onPress={submit} loading={busy} disabled={!email || !password} />
      <Text style={[T.bodyS, { textAlign: 'center' }]}>
        New to FitGPT? <Text style={{ color: C.accent }} onPress={() => router.replace('/(auth)/signup')}>Create an account</Text>
      </Text>
    </Screen>
  );
}
