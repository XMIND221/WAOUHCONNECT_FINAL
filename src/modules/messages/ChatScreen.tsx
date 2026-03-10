import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

type MessageItem = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

type ParticipantProfile = {
  user_id: string;
  full_name: string | null;
  email: string | null;
};

type ChatScreenProps = NativeStackScreenProps<RootStackParamList, 'Chat'>;

export function ChatScreen({ route }: ChatScreenProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { conversationId, conversationTitle } = route.params;
  const [content, setContent] = useState('');

  const membershipQuery = useQuery({
    queryKey: ['conversation-membership', conversationId, user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user?.id) {
        return false;
      }

      const { data, error } = await supabase
        .from('conversation_participants')
        .select('id')
        .eq('conversation_id', conversationId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return Boolean(data);
    },
  });

  const messagesQuery = useQuery({
    queryKey: ['messages', conversationId],
    enabled: membershipQuery.data === true,
    queryFn: async (): Promise<MessageItem[]> => {
      const { data, error } = await supabase
        .from('messages')
        .select('id,sender_id,content,created_at')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) {
        throw error;
      }

      return data ?? [];
    },
  });

  const participantProfilesQuery = useQuery({
    queryKey: ['chat-participants-profiles', conversationId],
    enabled: membershipQuery.data === true,
    queryFn: async (): Promise<Map<string, string>> => {
      const { data: participants, error: participantsError } = await supabase
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conversationId);

      if (participantsError) {
        throw participantsError;
      }

      const participantIds = Array.from(new Set((participants ?? []).map((item) => item.user_id)));
      if (participantIds.length === 0) {
        return new Map();
      }

      const { data: profiles, error: profilesError } = await supabase
        .from('user_profiles')
        .select('user_id,full_name,email')
        .in('user_id', participantIds);

      if (profilesError) {
        throw profilesError;
      }

      const map = new Map<string, string>();
      (profiles ?? []).forEach((profile) => {
        const typed = profile as ParticipantProfile;
        map.set(typed.user_id, resolveDisplayName(typed.full_name, typed.email, typed.user_id));
      });
      return map;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (messageContent: string) => {
      if (!user?.id) {
        throw new Error('Utilisateur non authentifie.');
      }

      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: messageContent,
      });

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setContent('');
      await queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      await queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] });
    },
  });

  useEffect(() => {
    if (membershipQuery.data !== true) {
      return;
    }

    const channel = supabase
      .channel(`chat-${conversationId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['messages', conversationId] }).catch(() => undefined);
          queryClient.invalidateQueries({ queryKey: ['conversations', user?.id] }).catch(() => undefined);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [conversationId, membershipQuery.data, queryClient, user?.id]);

  const messages = useMemo(() => messagesQuery.data ?? [], [messagesQuery.data]);
  const senderNameMap = useMemo(() => participantProfilesQuery.data ?? new Map<string, string>(), [participantProfilesQuery.data]);

  if (membershipQuery.isLoading) {
    return (
      <View style={styles.screen}>
        <ScreenState title="Verification de l'acces..." variant="loading" />
      </View>
    );
  }

  if (membershipQuery.data !== true) {
    return (
      <View style={styles.screen}>
        <ScreenState
          variant="error"
          title="Acces refuse a cette conversation"
          description="Contactez un administrateur si cela est inattendu."
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={conversationTitle ?? 'Discussion'} subtitle="Messagerie instantanee securisee" />
      {messagesQuery.isLoading ? <ScreenState variant="loading" title="Chargement des messages..." /> : null}
      {messagesQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les messages"
          description={messagesQuery.error instanceof Error ? messagesQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}

      <ScrollView contentContainerStyle={styles.messagesContainer}>
        {messages.map((message) => {
          const isMine = message.sender_id === user?.id;
          return (
            <View key={message.id} style={[styles.messageBubble, isMine ? styles.messageMine : styles.messageOther]}>
              {!isMine ? <Text style={styles.senderName}>{senderNameMap.get(message.sender_id) ?? 'Collaborateur'}</Text> : null}
              <Text style={[styles.messageText, isMine && styles.messageTextMine]}>{message.content}</Text>
              <Text style={[styles.messageDate, isMine && styles.messageDateMine]}>
                {new Date(message.created_at).toLocaleString()}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          onChangeText={setContent}
          placeholder="Ecrire un message..."
          style={styles.input}
          value={content}
        />
        <Pressable
          disabled={!content.trim() || sendMutation.isPending}
          onPress={() => sendMutation.mutate(content.trim())}
          style={({ pressed }) => [
            styles.sendButton,
            (!content.trim() || sendMutation.isPending) && styles.sendButtonDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.sendLabel}>{sendMutation.isPending ? '...' : 'Envoyer'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    gap: 12,
  },
  messagesContainer: {
    gap: 8,
    paddingBottom: 10,
  },
  messageBubble: {
    borderRadius: 10,
    maxWidth: '85%',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  messageMine: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
  },
  messageOther: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
  },
  messageText: {
    color: colors.text,
    fontSize: 14,
  },
  messageTextMine: {
    color: '#FFFFFF',
  },
  messageDate: {
    color: colors.mutedText,
    fontSize: 11,
    marginTop: 4,
  },
  messageDateMine: {
    color: '#FAD2D7',
  },
  senderName: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 3,
  },
  composer: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  sendButton: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 12,
  },
  sendButtonDisabled: {
    opacity: 0.6,
  },
  sendLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});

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
