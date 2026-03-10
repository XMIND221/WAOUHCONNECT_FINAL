import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { supabase } from '../../core/supabase/client';

type RolePermissionsProps = NativeStackScreenProps<RootStackParamList, 'RolePermissions'>;

type PermissionModule = 'dashboard' | 'workhub' | 'messages' | 'tasks' | 'files' | 'reports' | 'crm' | 'admin_members' | 'notifications';

type RolePermissionRow = {
  id: string;
  module: PermissionModule;
  can_read: boolean;
  can_write: boolean;
};

const MODULES: PermissionModule[] = ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'];

export function RolePermissionsScreen({ route }: RolePermissionsProps) {
  const queryClient = useQueryClient();
  const { roleId, roleName } = route.params;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const permissionsQuery = useQuery({
    queryKey: ['role-permissions-editor', roleId],
    queryFn: async (): Promise<RolePermissionRow[]> => {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('id,module,can_read,can_write')
        .eq('role_id', roleId);

      if (error) throw error;
      return (data ?? []) as RolePermissionRow[];
    },
  });

  const upsertPermissionMutation = useMutation({
    mutationFn: async (payload: { module: PermissionModule; can_read: boolean; can_write: boolean }) => {
      const { error } = await supabase.from('role_permissions').upsert(
        {
          role_id: roleId,
          module: payload.module,
          can_read: payload.can_read,
          can_write: payload.can_write,
        },
        { onConflict: 'role_id,module' },
      );

      if (error) throw error;
    },
    onSuccess: async () => {
      setErrorMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['role-permissions-editor', roleId] });
      await queryClient.invalidateQueries({ queryKey: ['role-permissions'] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour permissions impossible.');
    },
  });

  const rowsByModule = useMemo(() => {
    const map = new Map<PermissionModule, RolePermissionRow>();
    (permissionsQuery.data ?? []).forEach((row) => {
      map.set(row.module, row);
    });
    return map;
  }, [permissionsQuery.data]);

  const toggleRead = (module: PermissionModule) => {
    const row = rowsByModule.get(module);
    const nextRead = !(row?.can_read ?? false);
    const nextWrite = nextRead ? row?.can_write ?? false : false;
    upsertPermissionMutation.mutate({
      module,
      can_read: nextRead,
      can_write: nextWrite,
    });
  };

  const toggleWrite = (module: PermissionModule) => {
    const row = rowsByModule.get(module);
    const nextWrite = !(row?.can_write ?? false);
    const nextRead = nextWrite ? true : row?.can_read ?? false;
    upsertPermissionMutation.mutate({
      module,
      can_read: nextRead,
      can_write: nextWrite,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Permissions role</Text>
      <Text style={styles.subtitle}>{roleName}</Text>

      {MODULES.map((module) => {
        const row = rowsByModule.get(module);
        const canRead = row?.can_read ?? false;
        const canWrite = row?.can_write ?? false;

        return (
          <View key={module} style={styles.moduleCard}>
            <Text style={styles.moduleName}>{module}</Text>
            <View style={styles.actionsRow}>
              <Pressable
                onPress={() => toggleRead(module)}
                style={({ pressed }) => [styles.toggle, canRead && styles.toggleActive, pressed && styles.pressed]}
              >
                <Text style={[styles.toggleText, canRead && styles.toggleTextActive]}>Lecture: {canRead ? 'Oui' : 'Non'}</Text>
              </Pressable>
              <Pressable
                onPress={() => toggleWrite(module)}
                style={({ pressed }) => [styles.toggle, canWrite && styles.toggleActive, pressed && styles.pressed]}
              >
                <Text style={[styles.toggleText, canWrite && styles.toggleTextActive]}>Ecriture: {canWrite ? 'Oui' : 'Non'}</Text>
              </Pressable>
            </View>
          </View>
        );
      })}

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    paddingBottom: 16,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '600',
  },
  moduleCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
    padding: 10,
  },
  moduleName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggle: {
    backgroundColor: '#EEF2FF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  toggleActive: {
    backgroundColor: '#DBEAFE',
  },
  toggleText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  toggleTextActive: {
    fontWeight: '800',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
