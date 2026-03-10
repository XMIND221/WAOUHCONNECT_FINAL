import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { TextField } from '../../components/ui/TextField';
import { colors } from '../../core/theme/colors';
import { useAuthStore } from '../../store/authStore';
import { isValidEmail } from '../../utils/validators';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';

type LoginScreenProps = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen(_: LoginScreenProps) {
  const login = useAuthStore((state) => state.login);
  const loading = useAuthStore((state) => state.loading);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSubmit = useMemo(() => {
    return isValidEmail(email) && password.trim().length >= 6;
  }, [email, password]);

  const handleLogin = async () => {
    setErrorMessage(null);
    try {
      const nextSession = await login(email.trim().toLowerCase(), password);
      if (!nextSession) {
        setErrorMessage('Session non disponible apres connexion.');
      }
    } catch (error) {
      const fallbackMessage = 'Connexion impossible. Verifiez vos identifiants.';
      const message = error instanceof Error ? error.message : fallbackMessage;
      setErrorMessage(message);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.title}>Connexion WAOUH CONNECT</Text>
        <TextField
          autoCapitalize="none"
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          value={email}
        />
        <TextField label="Mot de passe" onChangeText={setPassword} secureTextEntry value={password} />

        {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}

        <PrimaryButton disabled={!canSubmit} label="Se connecter" loading={loading} onPress={handleLogin} />
        <Text style={styles.helperText}>Acces reserve aux utilisateurs internes WAOUH.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    gap: 14,
    padding: 18,
    width: '100%',
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '500',
  },
  helperText: {
    color: colors.mutedText,
    fontSize: 13,
    textAlign: 'center',
  },
});
