import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import type { RootStackParamList } from '../../core/navigation/RootNavigator';
import { canManageFiles } from '../../core/permissions/permissionService';
import { supabase } from '../../core/supabase/client';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { useAuthStore } from '../../store/authStore';

type UploadFileProps = NativeStackScreenProps<RootStackParamList, 'UploadFile'>;

type FileRow = {
  id: string;
};

export function UploadFileScreen({ navigation }: UploadFileProps) {
  const queryClient = useQueryClient();
  const role = useAuthStore((state) => state.role);
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);

  const canUpload = canManageFiles(role);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUploadedName, setLastUploadedName] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!canUpload) {
        throw new Error('Acces reserve admin/manager.');
      }
      if (!companyId || !userId) {
        throw new Error('Contexte entreprise/utilisateur introuvable.');
      }

      const picked = await DocumentPicker.getDocumentAsync({
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (picked.canceled || picked.assets.length === 0) {
        throw new Error('Aucun fichier selectionne.');
      }

      const asset = picked.assets[0];

      const { data: inserted, error: insertError } = await supabase
        .from('files')
        .insert({
          company_id: companyId,
          name: asset.name,
          path: '',
          type: asset.mimeType ?? 'application/octet-stream',
          size: asset.size ?? 0,
          uploaded_by: userId,
        })
        .select('id')
        .single();

      if (insertError || !inserted) {
        throw insertError ?? new Error('Creation metadata impossible.');
      }

      const row = inserted as FileRow;
      const storagePath = `${companyId}/${row.id}/${asset.name}`;

      const response = await fetch(asset.uri);
      const arrayBuffer = await response.arrayBuffer();

      const { error: uploadError } = await supabase.storage.from('company-files').upload(storagePath, arrayBuffer, {
        contentType: asset.mimeType ?? 'application/octet-stream',
        upsert: false,
      });

      if (uploadError) {
        await supabase.from('files').delete().eq('id', row.id);
        throw uploadError;
      }

      const { error: updateError } = await supabase
        .from('files')
        .update({
          path: storagePath,
        })
        .eq('id', row.id);

      if (updateError) {
        throw updateError;
      }

      return {
        fileId: row.id,
        fileName: asset.name,
      };
    },
    onSuccess: async ({ fileId, fileName }) => {
      setErrorMessage(null);
      setLastUploadedName(fileName);
      showActionToast('Fichier uploade');
      await queryClient.invalidateQueries({ queryKey: ['files', companyId] });
      navigation.replace('FilePreview', { fileId });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Upload impossible.');
    },
  });

  if (!canUpload) {
    return (
      <View style={styles.container}>
        <ScreenState variant="error" title="Acces reserve admin/manager" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenHeader title="Upload fichier" subtitle="Structure stockage: company_id / file_id / filename" />
      {uploadMutation.isPending ? <ScreenState variant="loading" title="Upload en cours..." /> : null}
      <PrimaryButton
        label={uploadMutation.isPending ? 'Upload en cours...' : 'Selectionner puis uploader'}
        loading={uploadMutation.isPending}
        onPress={() => {
          if (uploadMutation.isPending) {
            return;
          }
          confirmAction({
            title: 'Confirmer l upload',
            message: 'Selectionner puis envoyer un fichier vers le stockage entreprise.',
            confirmLabel: 'Continuer',
          })
            .then((confirmed) => {
              if (!confirmed) {
                return;
              }
              uploadMutation.mutate();
            })
            .catch(() => undefined);
        }}
      />
      {lastUploadedName ? <ScreenState variant="success" title={`Dernier upload: ${lastUploadedName}`} /> : null}
      {errorMessage ? <ScreenState variant="error" title="Upload impossible" description={errorMessage} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
});
