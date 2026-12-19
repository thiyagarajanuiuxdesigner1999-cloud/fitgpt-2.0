import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Screen, Field, Button, ErrorText, IconButton, s } from '../src/ui';
import { C, T } from '../src/theme';
import { api } from '../src/api';
import { useAuth } from '../src/auth';
import { notify } from '../src/confirm';

export default function ChangePassword() {
  const router = useRouter();
  const { applyToken } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const save = async () => {
    setErr(''); setBusy(true);
    try {
      const r = await api('/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      await applyToken(r.token);
      notify('Password changed', 'You stay signed in here. Other devices will need to sign in again.');
      router.back();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const eye = <Feather name={show ? 'eye-off' : 'eye'} size={20} color={C.text3} onPress={() => setShow(!show)} />;
  return (
    <Screen>
      <View style={s.row}>
        <IconButton icon="chevron-left" onPress={() => router.back()} />
        <Text style={[T.titleL, { flex: 1 }]}>Change password</Text>
      </View>
      <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry={!show} autoComplete="password" right={eye} />
      <Field label="New password" value={next} onChangeText={setNext} secureTextEntry={!show} autoComplete="new-password"
        help="At least 8 characters, with a number" />
      <ErrorText>{err}</ErrorText>
      <Button title="Save new password" onPress={save} loading={busy} disabled={!current || next.length < 8} />
      <Text style={[T.bodyS, { textAlign: 'center' }]}>
        Forgot your current password? Log out, then tap "Forgot password?" on the login screen.
      </Text>
    </Screen>
  );
}
