import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

type ConversationItem = {
  id: string;
  displayTitle: string;
  name: string | null;
  is_group: boolean;
  created_at: string;
  lastMessage: {
    content: string;
    created_at: string;
  } | null;
};

type MessagesListProps = NativeStackScreenProps<RootStackParamList, 'MessagesList'>;

export function MessagesListScreen({ navigation }: MessagesListProps) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const conversationsQuery = useQuery({
    queryKey: ['conversations', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<ConversationItem[]> => {
      if (!user?.id) {
        return [];
      }

      const { data: participantRows, error: participantsError } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', user.id);

      if (participantsError) {
        throw participantsError;
      }

      const conversationIds = (participantRows ?? []).map((row) => row.conversation_id);
      if (conversationIds.length === 0) {
        return [];
      }

      const { data: conversations, error: conversationsError } = await supabase
        .from('conversations')
        .select('id,name,is_group,created_at')
        .in('id', conversationIds);

      if (conversationsError) {
        throw conversationsError;
      }

      const { data: allParticipants, error: allParticipantsError } = await supabase
        .from('conversation_participants')
        .select('conversation_id,user_id')
        .in('conversation_id', conversationIds);

      if (allParticipantsError) {
        throw allParticipantsError;
      }

      const otherUserIds = Array.from(
        new Set(
          (allParticipants ?? [])
            .filter((participant) => participant.user_id !== user.id)
            .map((participant) => participant.user_id),
        ),
      );

      const profilesMap = new Map<string, { full_name: string | null; email: string | null }>();
      if (otherUserIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('user_profiles')
          .select('user_id,full_name,email')
          .in('user_id', otherUserIds);

        if (profilesError) {
          throw profilesError;
        }

        (profiles ?? []).forEach((profile) => {
          profilesMap.set(profile.user_id, {
            full_name: profile.full_name ?? null,
            email: profile.email ?? null,
          });
        });
      }

      const directNameByConversationId = new Map<string, string>();
      (allParticipants ?? []).forEach((participant) => {
        if (participant.user_id === user.id) {
          return;
        }

        const profile = profilesMap.get(participant.user_id);
        const label = resolveDisplayName(profile?.full_name ?? null, profile?.email ?? null, participant.user_id);
        if (!directNameByConversationId.has(participant.conversation_id)) {
          directNameByConversationId.set(participant.conversation_id, label);
        }
      });

      const { data: messages, error: messagesError } = await supabase
        .from('messages')
        .select('conversation_id,content,created_at')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false });

      if (messagesError) {
        throw messagesError;
      }

      const lastMessageByConversation = new Map<string, { content: string; created_at: string }>();
      (messages ?? []).forEach((message) => {
        if (!lastMessageByConversation.has(message.conversation_id)) {
          lastMessageByConversation.set(message.conversation_id, {
            content: message.content,
            created_at: message.created_at,
          });
        }
      });

      return (conversations ?? [])
        .map((conversation) => ({
          ...conversation,
          displayTitle: conversation.name ?? (conversation.is_group ? 'Groupe WAOUH' : (directNameByConversationId.get(conversation.id) ?? 'Discussion directe')),
          lastMessage: lastMessageByConversation.get(conversation.id) ?? null,
        }))
        .sort((a, b) => {
          const dateA = new Date(a.lastMessage?.created_at ?? a.created_at).getTime();
          const dateB = new Date(b.lastMessage?.created_at ?? b.created_at).getTime();
          return dateB - dateA;
        });
    },
  });

  useEffect(() => {
    if (!user?.id) {
      return;
    }

    const channel = supabase
      .channel(`messages-list-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => {
        queryClient.invalidateQueries({ queryKey: ['conversations', user.id] }).catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_participants' }, () => {
        queryClient.invalidateQueries({ queryKey: ['conversations', user.id] }).catch(() => undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
        queryClient.invalidateQueries({ queryKey: ['conversations', user.id] }).catch(() => undefined);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [queryClient, user?.id]);

  const conversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Messagerie interne" subtitle="Conversations en temps reel" />

      <PrimaryButton label="Nouvelle conversation" onPress={() => navigation.navigate('NewConversation')} />

      {conversationsQuery.isLoading ? <ScreenState variant="loading" title="Chargement des conversations..." /> : null}
      {conversationsQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les conversations"
          description={conversationsQuery.error instanceof Error ? conversationsQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {conversations.length === 0 && !conversationsQuery.isLoading && !conversationsQuery.isError ? (
        <ScreenState variant="empty" title="Aucune conversation pour le moment" />
      ) : null}

      <View style={styles.list}>
        {conversations.map((conversation) => (
          <Pressable
            key={conversation.id}
            onPress={() =>
              navigation.navigate('Chat', {
                conversationId: conversation.id,
                conversationTitle: conversation.displayTitle,
              })
            }
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Text style={styles.itemTitle}>{conversation.displayTitle}</Text>
            <Text style={styles.itemMessage}>{conversation.lastMessage?.content ?? 'Aucun message'}</Text>
            <Text style={styles.itemDate}>
              {new Date(conversation.lastMessage?.created_at ?? conversation.created_at).toLocaleString()}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  list: {
    gap: 10,
  },
  item: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
    padding: 12,
  },
  itemTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  itemMessage: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
  itemDate: {
    color: colors.mutedText,
    fontSize: 12,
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
