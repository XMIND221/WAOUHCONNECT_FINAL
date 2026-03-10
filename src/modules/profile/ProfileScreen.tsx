import { useMutation } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canAccessModule } from '../../core/permissions/permissionService';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { ROLE_LABELS } from '../../types/auth';
import { useAuthStore } from '../../store/authStore';

const PWA_URL = process.env.EXPO_PUBLIC_PWA_URL ?? 'https://waouhconnect.app';

export function ProfileScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const role = useAuthStore((state) => state.role);
  const refreshProfile = useAuthStore((state) => state.refreshProfile);

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackType, setFeedbackType] = useState<'ok' | 'error'>('ok');

  const initials = useMemo(() => getInitials(profile?.full_name ?? profile?.email ?? user?.email ?? 'WA'), [profile?.email, profile?.full_name, user?.email]);

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.id) {
        throw new Error('Profil introuvable.');
      }

      const { error } = await supabase.from('user_profiles').update({ full_name: fullName.trim() || null }).eq('id', profile.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      await refreshProfile();
      setFeedbackType('ok');
      setFeedback('Profil mis a jour.');
      showActionToast('Profil mis a jour');
    },
    onError: (error) => {
      setFeedbackType('error');
      setFeedback(error instanceof Error ? error.message : 'Mise a jour profil impossible.');
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      setFeedbackType('ok');
      setFeedback('Mot de passe mis a jour.');
      showActionToast('Mot de passe mis a jour');
      setNewPassword('');
    },
    onError: (error) => {
      setFeedbackType('error');
      setFeedback(error instanceof Error ? error.message : 'Mise a jour impossible.');
    },
  });

  return (
    <View style={styles.container}>
      <ScreenHeader title="Espace utilisateur" subtitle="Profil, raccourcis navigation et acces PWA" />

      <View style={styles.heroCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.heroMain}>
          <Text style={styles.heroName}>{profile?.full_name ?? 'Utilisateur WAOUH'}</Text>
          <Text style={styles.heroMeta}>{profile?.email ?? user?.email ?? 'Email non renseigne'}</Text>
          <Text style={styles.heroMeta}>{role ? ROLE_LABELS[role] : 'Role non renseigne'}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Navigation rapide</Text>
        <View style={styles.quickGrid}>
          {canAccessModule(role, 'messages') ? <QuickLink label="Messages" onPress={() => navigation.navigate('MessagesList')} /> : null}
          {canAccessModule(role, 'tasks') ? <QuickLink label="Taches" onPress={() => navigation.navigate('TasksList')} /> : null}
          <QuickLink label="Notifications" onPress={() => navigation.navigate('NotificationsList')} />
          {canAccessModule(role, 'crm') ? <QuickLink label="CRM" onPress={() => navigation.navigate('Crm')} /> : null}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Mon profil</Text>
        <TextField label="Nom complet" onChangeText={setFullName} value={fullName} />
        <PrimaryButton
          disabled={updateProfileMutation.isPending}
          label={updateProfileMutation.isPending ? 'Enregistrement...' : 'Enregistrer le profil'}
          loading={updateProfileMutation.isPending}
          onPress={() => {
            setFeedback(null);
            updateProfileMutation.mutate();
          }}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Changer le mot de passe</Text>
        <TextField label="Nouveau mot de passe" onChangeText={setNewPassword} secureTextEntry value={newPassword} />
        <PrimaryButton
          disabled={newPassword.trim().length < 8}
          label={updatePasswordMutation.isPending ? 'Mise a jour...' : 'Mettre a jour'}
          loading={updatePasswordMutation.isPending}
          onPress={() => {
            if (newPassword.trim().length < 8) {
              return;
            }
            confirmAction({
              title: 'Confirmer le changement',
              message: 'Voulez-vous vraiment modifier votre mot de passe ?',
              confirmLabel: 'Modifier',
            })
              .then((confirmed) => {
                if (!confirmed) {
                  return;
                }
                setFeedback(null);
                updatePasswordMutation.mutate();
              })
              .catch(() => undefined);
          }}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Acces PWA</Text>
        <Text style={styles.pwaText}>Lien a partager: {PWA_URL}</Text>
        <Text style={styles.pwaText}>Installation: ouvrir le lien puis "Ajouter a l'ecran d'accueil".</Text>
        <Pressable onPress={() => void Linking.openURL(PWA_URL)} style={({ pressed }) => [styles.pwaButton, pressed && styles.pressed]}>
          <Text style={styles.pwaButtonText}>Ouvrir le lien PWA</Text>
        </Pressable>
      </View>

      {feedback ? (
        <ScreenState
          variant={feedbackType === 'ok' ? 'success' : 'error'}
          title={feedbackType === 'ok' ? feedback : 'Action impossible'}
          description={feedbackType === 'error' ? feedback : undefined}
        />
      ) : null}
    </View>
  );
}

function QuickLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.quickLink, pressed && styles.pressed]}>
      <Text style={styles.quickLinkText}>{label}</Text>
    </Pressable>
  );
}

function getInitials(value: string): string {
  const parts = value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return 'WA';
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  heroCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 12,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#FCE8EA',
    borderColor: '#F4C9CE',
    borderRadius: 28,
    borderWidth: 1,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  avatarText: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '800',
  },
  heroMain: {
    flex: 1,
    gap: 2,
  },
  heroName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  heroMeta: {
    color: colors.mutedText,
    fontSize: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    padding: 12,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickLink: {
    backgroundColor: '#EEF2FF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  quickLinkText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  pwaText: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  pwaButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0E7FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  pwaButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.82,
  },
});
