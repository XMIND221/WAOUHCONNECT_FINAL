import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScalePressable } from '../../components/ui/ScalePressable';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canManageFiles } from '../../core/permissions/permissionService';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';
import { supabase } from '../../core/supabase/client';
import { useAuthStore } from '../../store/authStore';

type FileRow = {
  id: string;
  company_id: string;
  name: string;
  path: string;
  type: string;
  size: number;
  uploaded_by: string;
  created_at: string;
};

type FilesListProps = NativeStackScreenProps<RootStackParamList, 'FilesList'>;

const formatSize = (size: number): string => {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export function FilesListScreen({ navigation }: FilesListProps) {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const canUpload = canManageFiles(role);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeType, setActiveType] = useState<'all' | 'document' | 'image' | 'audio' | 'video' | 'archive' | 'other'>('all');

  const filesQuery = useQuery({
    queryKey: ['files', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<FileRow[]> => {
      const { data, error } = await supabase
        .from('files')
        .select('id,company_id,name,path,type,size,uploaded_by,created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }
      return (data ?? []) as FileRow[];
    },
  });

  useEffect(() => {
    if (!companyId) {
      return;
    }

    const channel = supabase
      .channel(`files-${companyId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'files' }, () => {
        queryClient.invalidateQueries({ queryKey: ['files', companyId] }).catch(() => undefined);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
    };
  }, [companyId, queryClient]);

  const files = useMemo(() => filesQuery.data ?? [], [filesQuery.data]);
  const filteredFiles = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return files.filter((file) => {
      const typeMatch = activeType === 'all' ? true : resolveFileKind(file.type) === activeType;
      const searchMatch = search.length === 0 ? true : `${file.name} ${file.type}`.toLowerCase().includes(search);
      return typeMatch && searchMatch;
    });
  }, [activeType, files, searchTerm]);

  const typeCounts = useMemo(() => {
    return {
      all: files.length,
      document: files.filter((file) => resolveFileKind(file.type) === 'document').length,
      image: files.filter((file) => resolveFileKind(file.type) === 'image').length,
      audio: files.filter((file) => resolveFileKind(file.type) === 'audio').length,
      video: files.filter((file) => resolveFileKind(file.type) === 'video').length,
      archive: files.filter((file) => resolveFileKind(file.type) === 'archive').length,
      other: files.filter((file) => resolveFileKind(file.type) === 'other').length,
    };
  }, [files]);

  return (
    <View style={styles.container}>
      <ScreenHeader title="Fichiers entreprise" subtitle="Documents partages et accessibles par role" />
      {canUpload ? <PrimaryButton label="Uploader un fichier" onPress={() => navigation.navigate('UploadFile')} /> : null}
      <View style={styles.controls}>
        <TextField label="Rechercher un fichier (nom ou type)" onChangeText={setSearchTerm} value={searchTerm} />
        <View style={styles.chipsRow}>
          <FileTypeChip active={activeType === 'all'} label={`Tous (${typeCounts.all})`} onPress={() => setActiveType('all')} />
          <FileTypeChip active={activeType === 'document'} label={`Docs (${typeCounts.document})`} onPress={() => setActiveType('document')} />
          <FileTypeChip active={activeType === 'image'} label={`Images (${typeCounts.image})`} onPress={() => setActiveType('image')} />
          <FileTypeChip active={activeType === 'audio'} label={`Audio (${typeCounts.audio})`} onPress={() => setActiveType('audio')} />
          <FileTypeChip active={activeType === 'video'} label={`Video (${typeCounts.video})`} onPress={() => setActiveType('video')} />
          <FileTypeChip active={activeType === 'archive'} label={`Archives (${typeCounts.archive})`} onPress={() => setActiveType('archive')} />
          <FileTypeChip active={activeType === 'other'} label={`Autres (${typeCounts.other})`} onPress={() => setActiveType('other')} />
        </View>
      </View>

      {filesQuery.isLoading ? <ScreenState variant="loading" title="Chargement des fichiers..." /> : null}
      {filesQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger les fichiers"
          description={filesQuery.error instanceof Error ? filesQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {filteredFiles.length === 0 && !filesQuery.isLoading && !filesQuery.isError ? (
        <ScreenState variant="empty" title="Aucun fichier disponible" />
      ) : null}

      <View style={styles.list}>
        {filteredFiles.map((file) => (
          <ScalePressable
            accessibilityLabel={`Ouvrir le fichier ${file.name}`}
            key={file.id}
            onPress={() => navigation.navigate('FilePreview', { fileId: file.id })}
            pressedStyle={styles.pressed}
            style={styles.fileCard}
          >
            <Text style={styles.fileName}>{file.name}</Text>
            <Text style={styles.meta}>Categorie: {fileTypeLabel(resolveFileKind(file.type))}</Text>
            <Text style={styles.meta}>Taille: {formatSize(file.size)}</Text>
            <Text style={styles.meta}>Uploader: {file.uploaded_by}</Text>
            <Text style={styles.meta}>Date: {new Date(file.created_at).toLocaleString()}</Text>
          </ScalePressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: metrics.spacing.sm,
  },
  controls: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: metrics.spacing.xs,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  list: {
    gap: metrics.spacing.xs,
  },
  fileCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: 3,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  fileName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  meta: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.85,
  },
  chip: {
    backgroundColor: colors.infoSoft,
    borderColor: colors.border,
    borderRadius: metrics.radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: colors.info,
    borderColor: colors.info,
  },
  chipText: {
    color: colors.info,
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: colors.primaryText,
  },
});

function resolveFileKind(type: string): 'document' | 'image' | 'audio' | 'video' | 'archive' | 'other' {
  const normalized = (type ?? '').toLowerCase();
  if (normalized.startsWith('image/')) return 'image';
  if (normalized.startsWith('audio/')) return 'audio';
  if (normalized.startsWith('video/')) return 'video';
  if (normalized.includes('pdf') || normalized.includes('word') || normalized.includes('excel') || normalized.includes('sheet') || normalized.includes('text')) return 'document';
  if (normalized.includes('zip') || normalized.includes('rar') || normalized.includes('7z') || normalized.includes('tar')) return 'archive';
  return 'other';
}

function fileTypeLabel(type: ReturnType<typeof resolveFileKind>) {
  if (type === 'document') return 'Document';
  if (type === 'image') return 'Image';
  if (type === 'audio') return 'Audio';
  if (type === 'video') return 'Video';
  if (type === 'archive') return 'Archive';
  return 'Autre';
}

function FileTypeChip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <ScalePressable
      accessibilityLabel={`Filtrer par ${label}`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      pressedStyle={{ opacity: 0.85 }}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </ScalePressable>
  );
}
