import { useState } from 'react';
import { Text, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Field, Button, IconButton, ErrorText, s } from '../../src/ui';
import { C, T } from '../../src/theme';
import { useAuth } from '../../src/auth';
import { openLegal } from '../../src/confirm';

export default function Signup() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [f, setF] = useState({ fullName: '', email: '', password: '' });
  const [agree, setAgree] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    if (!agree) return setErr('Please accept the Terms and Privacy Policy to continue.');
    setBusy(true);
    try { await signIn('signup', f); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <IconButton icon="chevron-left" onPress={() => router.back()} />
      <Text style={T.display}>Create your <Text style={{ color: C.accent }}>account</Text></Text>
      <Text style={T.body}>Start your 7-day free trial. No card needed.</Text>
      <Field label="Full name" value={f.fullName} onChangeText={(v) => setF({ ...f, fullName: v })} autoComplete="name" />
      <Field label="Email" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Password" value={f.password} onChangeText={(v) => setF({ ...f, password: v })} secureTextEntry={!show}
        help="At least 8 characters, with a number" autoComplete="new-password"
        right={<Feather name={show ? 'eye-off' : 'eye'} size={20} color={C.text3} onPress={() => setShow(!show)} />} />
      {/* Unchecked by default on purpose */}
      <Pressable onPress={() => setAgree(!agree)} style={[s.row, { alignItems: 'flex-start' }]}>
        <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: agree ? C.accent : C.borderStrong, backgroundColor: agree ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {agree && <Feather name="check" size={14} color={C.onAccent} />}
        </View>
        <Text style={[T.bodyS, { flex: 1 }]}>I agree to the <Text style={{ color: C.accent, textDecorationLine: 'underline' }} onPress={() => openLegal('terms')}>Terms of Service</Text> and <Text style={{ color: C.accent, textDecorationLine: 'underline' }} onPress={() => openLegal('privacy')}>Privacy Policy</Text></Text>
      </Pressable>
      <ErrorText>{err}</ErrorText>
      <Button title="Create account" onPress={submit} loading={busy} />
      <Text style={[T.bodyS, { textAlign: 'center' }]}>
        Already have an account? <Text style={{ color: C.accent }} onPress={() => router.replace('/(auth)/login')}>Log in</Text>
      </Text>
    </Screen>
  );
}
