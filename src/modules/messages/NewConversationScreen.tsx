import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { useAuthStore } from '../../store/authStore';
import { ROLE_LABELS, isCompanyRole } from '../../types/auth';

type NewConversationScreenProps = NativeStackScreenProps<RootStackParamList, 'NewConversation'>;

type MemberOption = {
  user_id: string;
  displayName: string;
  email: string | null;
  roleLabel: string;
};

export function NewConversationScreen({ navigation }: NewConversationScreenProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const companyId = useAuthStore((state) => state.company_id);

  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [isGroup, setIsGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members-for-conversation', companyId, user?.id],
    enabled: Boolean(companyId && user?.id),
    queryFn: async (): Promise<MemberOption[]> => {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('user_id,full_name,email,role')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .neq('user_id', user?.id ?? '')
        .order('full_name', { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []).map((member) => ({
        user_id: member.user_id,
        displayName: resolveDisplayName(member.full_name, member.email, member.user_id),
        email: member.email ?? null,
        roleLabel: isCompanyRole(member.role) ? ROLE_LABELS[member.role] : 'Role inconnu',
      }));
    },
  });

  const createConversationMutation = useMutation({
    mutationFn: async () => {
      if (!user?.id) {
        throw new Error('Utilisateur non authentifie.');
      }
      if (selectedUsers.length === 0) {
        throw new Error('Selectionnez au moins un membre.');
      }

      const shouldBeGroup = isGroup || selectedUsers.length > 1;
      const title = shouldBeGroup ? groupName.trim() || 'Groupe WAOUH' : null;
      const conversationId = generateUuidV4();

      const { error: conversationError } = await supabase
        .from('conversations')
        .insert({
          id: conversationId,
          name: title,
          is_group: shouldBeGroup,
        });

      if (conversationError) {
        throw conversationError ?? new Error('Creation de conversation impossible.');
      }

      const { error: insertSelfError } = await supabase.from('conversation_participants').insert({
        conversation_id: conversationId,
        user_id: user.id,
      });

      if (insertSelfError) {
        throw insertSelfError;
      }

      const participants = Array.from(new Set(selectedUsers)).map((participantId) => ({
        conversation_id: conversationId,
        user_id: participantId,
      }));

      const { error: participantsError } =
        participants.length > 0 ? await supabase.from('conversation_participants').insert(participants) : { error: null };

      if (participantsError) {
        throw participantsError;
      }

      return {
        id: conversationId,
        name: title,
        is_group: shouldBeGroup,
      };
    },
    onSuccess: async (conversation) => {
      await queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] });
      setErrorMessage(null);
      setSuccessMessage('Conversation creee avec succes.');
      showActionToast('Conversation creee');
      navigation.replace('Chat', {
        conversationId: conversation.id,
        conversationTitle: conversation.name ?? (conversation.is_group ? 'Groupe WAOUH' : 'Discussion'),
      });
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
    },
  });

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);

  const toggleMember = (memberId: string) => {
    setSelectedUsers((prev) => (prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]));
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="Nouvelle conversation" subtitle="Directe ou groupe" />
      {membersQuery.isLoading ? <ScreenState variant="loading" title="Chargement des membres..." /> : null}
      {membersQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les membres"
          description={membersQuery.error instanceof Error ? membersQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {successMessage ? <ScreenState variant="success" title={successMessage} /> : null}

      <Pressable onPress={() => setIsGroup((prev) => !prev)} style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
        <Text style={styles.toggleText}>Mode: {isGroup ? 'Groupe' : 'Discussion directe'}</Text>
      </Pressable>

      {isGroup ? (
        <TextField
          autoCapitalize="sentences"
          label="Nom du groupe"
          onChangeText={setGroupName}
          value={groupName}
        />
      ) : null}

      <Text style={styles.subtitle}>Selection des membres</Text>

      <View style={styles.memberList}>
        {members.map((member) => {
          const selected = selectedUsers.includes(member.user_id);
          return (
            <Pressable
              key={member.user_id}
              onPress={() => toggleMember(member.user_id)}
              style={({ pressed }) => [styles.memberItem, selected && styles.memberItemSelected, pressed && styles.pressed]}
            >
              <View style={styles.memberTopRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{getInitials(member.displayName)}</Text>
                </View>
                <View style={styles.memberMain}>
                  <Text style={styles.memberId}>{member.displayName}</Text>
                  {member.email ? <Text style={styles.memberEmail}>{member.email}</Text> : null}
                </View>
              </View>
              <View style={styles.memberFooter}>
                <Text style={styles.memberRole}>{member.roleLabel}</Text>
                {selected ? <Text style={styles.selectedTag}>Selectionne</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <PrimaryButton
        disabled={selectedUsers.length === 0}
        label={createConversationMutation.isPending ? 'Creation...' : 'Creer la conversation'}
        loading={createConversationMutation.isPending}
        onPress={() => {
          if (selectedUsers.length === 0 || createConversationMutation.isPending) {
            return;
          }

          confirmAction({
            title: 'Creer cette conversation ?',
            message: 'Les participants selectionnes seront ajoutes immediatement.',
            confirmLabel: 'Creer',
          })
            .then((confirmed) => {
              if (!confirmed) {
                return;
              }
              setSuccessMessage(null);
              createConversationMutation.mutate();
            })
            .catch(() => undefined);
        }}
      />

      {errorMessage ? <ScreenState variant="error" title="Creation impossible" description={errorMessage} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 16,
  },
  subtitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  toggle: {
    alignSelf: 'flex-start',
    backgroundColor: '#FCE8EA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  toggleText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  memberList: {
    gap: 8,
  },
  memberItem: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
    padding: 10,
  },
  memberItemSelected: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: '#FFF7F8',
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  memberMain: {
    flex: 1,
    gap: 2,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: '#FCE8EA',
    borderColor: '#F4C9CE',
    borderRadius: 16,
    borderWidth: 1,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  avatarText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  memberId: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  memberEmail: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  memberRole: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  memberFooter: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  selectedTag: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});

function getInitials(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return 'WA';
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

function resolveDisplayName(fullName: string | null, email: string | null, userId: string) {
  const cleanedName = (fullName ?? '').trim();
  if (cleanedName && !looksLikeUuid(cleanedName)) {
    return cleanedName;
  }

  if (email && email.includes('@')) {
    return email.split('@')[0] ?? email;
  }

  return userId.slice(0, 8);
}

function looksLikeUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function generateUuidV4(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    cryptoApi.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (error && typeof error === 'object') {
    const errObj = error as { message?: string; details?: string; hint?: string; code?: string };
    return [errObj.message, errObj.details, errObj.hint, errObj.code].filter(Boolean).join(' | ') || 'Creation impossible.';
  }

  return 'Creation impossible.';
}
