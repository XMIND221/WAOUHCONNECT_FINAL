import { useMutation, useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';
import { supabase } from '../../core/supabase/client';

type FilePreviewProps = NativeStackScreenProps<RootStackParamList, 'FilePreview'>;

type FileRow = {
  id: string;
  name: string;
  path: string;
  type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
};

const formatSize = (size: number): string => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export function FilePreviewScreen({ route }: FilePreviewProps) {
  const { fileId } = route.params;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileQuery = useQuery({
    queryKey: ['file-preview', fileId],
    queryFn: async (): Promise<FileRow> => {
      const { data, error } = await supabase
        .from('files')
        .select('id,name,path,type,size,uploaded_by,created_at')
        .eq('id', fileId)
        .single();

      if (error || !data) {
        throw error ?? new Error('Fichier introuvable.');
      }
      return data as FileRow;
    },
  });

  const downloadMutation = useMutation({
    mutationFn: async (path: string) => {
      const { data, error } = await supabase.storage.from('company-files').createSignedUrl(path, 120);
      if (error || !data?.signedUrl) {
        throw error ?? new Error('URL de telechargement indisponible.');
      }
      await Linking.openURL(data.signedUrl);
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Telechargement impossible.');
    },
  });

  const file = useMemo(() => fileQuery.data ?? null, [fileQuery.data]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Apercu fichier" subtitle="Metadonnees et acces de telechargement securise" />
      {fileQuery.isLoading ? <ScreenState variant="loading" title="Chargement fichier..." /> : null}
      {!fileQuery.isLoading && !file ? <ScreenState variant="error" title="Fichier introuvable" /> : null}
      {file ? (
        <View style={styles.card}>
          <Text style={styles.title}>{file.name}</Text>
          <Text style={styles.meta}>Type: {file.type}</Text>
          <Text style={styles.meta}>Taille: {formatSize(file.size)}</Text>
          <Text style={styles.meta}>Uploader: {file.uploaded_by}</Text>
          <Text style={styles.meta}>Date: {new Date(file.created_at).toLocaleString()}</Text>
          <Text style={styles.meta}>Path: {file.path}</Text>
          <PrimaryButton
            label={downloadMutation.isPending ? 'Preparation...' : 'Telecharger'}
            loading={downloadMutation.isPending}
            onPress={() => downloadMutation.mutate(file.path)}
          />
        </View>
      ) : null}
      {errorMessage ? <ScreenState variant="error" title="Telechargement impossible" description={errorMessage} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: metrics.spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: metrics.spacing.xs,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  meta: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '500',
  },
});
