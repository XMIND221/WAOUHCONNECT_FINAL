import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { ScalePressable } from '../../components/ui/ScalePressable';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { ScreenState } from '../../components/ui/ScreenState';
import { TextField } from '../../components/ui/TextField';
import { colors } from '../../core/theme/colors';
import { metrics } from '../../core/theme/metrics';
import { supabase } from '../../core/supabase/client';
import { confirmAction, showActionToast } from '../../core/ui/feedback';
import { useAuthStore } from '../../store/authStore';

type LeadStatus = 'new' | 'contacted' | 'proposal' | 'won' | 'lost';

type CrmLead = {
  id: string;
  company_id: string;
  name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  status: LeadStatus;
  notes: string | null;
  owner_user_id: string | null;
  created_at: string;
};

const STATUS_ORDER: LeadStatus[] = ['new', 'contacted', 'proposal', 'won', 'lost'];

export function CrmScreen() {
  const queryClient = useQueryClient();
  const companyId = useAuthStore((state) => state.company_id);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeStatus, setActiveStatus] = useState<'all' | LeadStatus>('all');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const leadsQuery = useQuery({
    queryKey: ['crm-leads', companyId],
    enabled: Boolean(companyId),
    queryFn: async (): Promise<CrmLead[]> => {
      const { data, error } = await supabase
        .from('crm_leads')
        .select('id,company_id,name,company_name,email,phone,status,notes,owner_user_id,created_at')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as CrmLead[];
    },
  });

  const createLeadMutation = useMutation({
    mutationFn: async () => {
      if (!companyId || !userId) {
        throw new Error('Contexte utilisateur/entreprise introuvable.');
      }
      if (!name.trim()) {
        throw new Error('Le nom du prospect est obligatoire.');
      }

      const { error } = await supabase.from('crm_leads').insert({
        company_id: companyId,
        name: name.trim(),
        company_name: companyName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        status: 'new',
        notes: notes.trim() || null,
        owner_user_id: userId,
      });

      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setName('');
      setCompanyName('');
      setEmail('');
      setPhone('');
      setNotes('');
      setErrorMessage(null);
      setSuccessMessage('Prospect ajoute avec succes.');
      showActionToast('Prospect ajoute');
      await queryClient.invalidateQueries({ queryKey: ['crm-leads', companyId] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Creation prospect impossible.');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (payload: { leadId: string; status: LeadStatus }) => {
      const { error } = await supabase.from('crm_leads').update({ status: payload.status }).eq('id', payload.leadId);
      if (error) {
        throw error;
      }
    },
    onSuccess: async () => {
      setErrorMessage(null);
      setSuccessMessage('Statut CRM mis a jour.');
      showActionToast('Statut mis a jour');
      await queryClient.invalidateQueries({ queryKey: ['crm-leads', companyId] });
    },
    onError: (error) => {
      setErrorMessage(error instanceof Error ? error.message : 'Mise a jour CRM impossible.');
    },
  });

  const filteredLeads = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return (leadsQuery.data ?? []).filter((lead) => {
      const statusMatch = activeStatus === 'all' ? true : lead.status === activeStatus;
      const searchable = `${lead.name} ${lead.company_name ?? ''} ${lead.email ?? ''} ${lead.phone ?? ''}`.toLowerCase();
      const searchMatch = search.length === 0 ? true : searchable.includes(search);
      return statusMatch && searchMatch;
    });
  }, [activeStatus, leadsQuery.data, searchTerm]);

  const grouped = useMemo(() => {
    const map = new Map<LeadStatus, CrmLead[]>();
    STATUS_ORDER.forEach((status) => map.set(status, []));
    filteredLeads.forEach((lead) => {
      const list = map.get(lead.status) ?? [];
      list.push(lead);
      map.set(lead.status, list);
    });
    return map;
  }, [filteredLeads]);

  const stats = useMemo(() => {
    const source = leadsQuery.data ?? [];
    const total = source.length;
    const newCount = source.filter((lead) => lead.status === 'new').length;
    const proposalCount = source.filter((lead) => lead.status === 'proposal').length;
    const wonCount = source.filter((lead) => lead.status === 'won').length;
    return { total, newCount, proposalCount, wonCount };
  }, [leadsQuery.data]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenHeader title="CRM" subtitle="Pipeline prospects et suivi commercial" />
      {leadsQuery.isLoading ? <ScreenState variant="loading" title="Chargement CRM..." /> : null}
      {leadsQuery.isError ? (
        <ScreenState
          variant="error"
          title="Impossible de charger le pipeline CRM"
          description={leadsQuery.error instanceof Error ? leadsQuery.error.message : 'Erreur inconnue'}
        />
      ) : null}
      {successMessage ? <ScreenState variant="success" title={successMessage} /> : null}
      <View style={styles.kpiRow}>
        <KpiMiniCard label="Total prospects" value={String(stats.total)} />
        <KpiMiniCard label="Nouveaux" value={String(stats.newCount)} />
        <KpiMiniCard label="Propositions" value={String(stats.proposalCount)} />
        <KpiMiniCard label="Gagnes" value={String(stats.wonCount)} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recherche et filtres</Text>
        <TextField label="Rechercher un contact (nom, societe, email, telephone)" onChangeText={setSearchTerm} value={searchTerm} />
        <View style={styles.statusRow}>
          <StatusFilterChip active={activeStatus === 'all'} label={`Tous (${stats.total})`} onPress={() => setActiveStatus('all')} />
          {STATUS_ORDER.map((status) => (
            <StatusFilterChip
              key={`filter-${status}`}
              active={activeStatus === status}
              label={statusLabel(status)}
              onPress={() => setActiveStatus(status)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nouveau prospect</Text>
        <TextField label="Nom" onChangeText={setName} value={name} />
        <TextField label="Societe" onChangeText={setCompanyName} value={companyName} />
        <TextField autoCapitalize="none" keyboardType="email-address" label="Email" onChangeText={setEmail} value={email} />
        <TextField keyboardType="phone-pad" label="Telephone" onChangeText={setPhone} value={phone} />
        <TextField label="Notes" onChangeText={setNotes} value={notes} />
        <PrimaryButton
          disabled={!name.trim()}
          label={createLeadMutation.isPending ? 'Creation...' : 'Ajouter prospect'}
          loading={createLeadMutation.isPending}
          onPress={() => {
            if (createLeadMutation.isPending) {
              return;
            }
            setSuccessMessage(null);
            createLeadMutation.mutate();
          }}
        />
      </View>

      {STATUS_ORDER.map((status) => {
        const rows = grouped.get(status) ?? [];
        return (
          <View key={status} style={styles.section}>
            <Text style={styles.sectionTitle}>
              {statusLabel(status)} ({rows.length})
            </Text>
            {rows.length === 0 ? <Text style={styles.info}>Aucun prospect.</Text> : null}
            {rows.map((lead) => (
              <View key={lead.id} style={styles.leadCard}>
                <Text style={styles.leadName}>{lead.name}</Text>
                <Text style={styles.leadMeta}>Societe: {lead.company_name ?? 'Non renseignee'}</Text>
                <Text style={styles.leadMeta}>Email: {lead.email ?? 'Non renseigne'}</Text>
                <Text style={styles.leadMeta}>Telephone: {lead.phone ?? 'Non renseigne'}</Text>
                {lead.notes ? <Text style={styles.leadMeta}>Notes: {lead.notes}</Text> : null}
                <View style={styles.statusRow}>
                  {STATUS_ORDER.map((nextStatus) => (
                    <ScalePressable
                      accessibilityLabel={`Passer le prospect ${lead.name} au statut ${statusLabel(nextStatus)}`}
                      accessibilityState={{ selected: lead.status === nextStatus }}
                      key={`${lead.id}-${nextStatus}`}
                      onPress={() => {
                        if (lead.status === nextStatus || updateStatusMutation.isPending) {
                          return;
                        }

                        confirmAction({
                          title: 'Changer le statut ?',
                          message: `Passer le prospect sur "${statusLabel(nextStatus)}".`,
                          confirmLabel: 'Valider',
                        })
                          .then((confirmed) => {
                            if (!confirmed) {
                              return;
                            }
                            setSuccessMessage(null);
                            updateStatusMutation.mutate({ leadId: lead.id, status: nextStatus });
                          })
                          .catch(() => undefined);
                      }}
                      pressedStyle={styles.pressed}
                      style={[styles.statusChip, lead.status === nextStatus && styles.statusChipActive]}
                    >
                      <Text style={[styles.statusChipText, lead.status === nextStatus && styles.statusChipTextActive]}>{statusLabel(nextStatus)}</Text>
                    </ScalePressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        );
      })}

      {errorMessage ? <Text style={styles.error}>{errorMessage}</Text> : null}
    </ScrollView>
  );
}

function statusLabel(status: LeadStatus) {
  if (status === 'new') return 'Nouveau';
  if (status === 'contacted') return 'Contacte';
  if (status === 'proposal') return 'Proposition';
  if (status === 'won') return 'Gagne';
  return 'Perdu';
}

const styles = StyleSheet.create({
  container: {
    gap: metrics.spacing.sm,
    paddingBottom: metrics.spacing.lg,
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: metrics.spacing.xs,
  },
  section: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    gap: metrics.spacing.xs,
    padding: metrics.spacing.sm,
    ...metrics.shadow.card,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  info: {
    color: colors.mutedText,
    fontSize: 13,
  },
  leadCard: {
    backgroundColor: colors.surfaceNeutral,
    borderColor: colors.border,
    borderRadius: metrics.radius.sm,
    borderWidth: 1,
    gap: 4,
    padding: metrics.spacing.sm,
  },
  leadName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  leadMeta: {
    color: colors.mutedText,
    fontSize: 12,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  statusChip: {
    backgroundColor: colors.infoSoft,
    borderRadius: metrics.radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  statusChipActive: {
    backgroundColor: colors.info,
  },
  statusChipText: {
    color: colors.info,
    fontSize: 11,
    fontWeight: '600',
  },
  statusChipTextActive: {
    color: colors.primaryText,
    fontWeight: '800',
  },
  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
});

function KpiMiniCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.section}>
      <Text style={styles.leadMeta}>{label}</Text>
      <Text style={styles.leadName}>{value}</Text>
    </View>
  );
}

function StatusFilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <ScalePressable
      accessibilityLabel={`Filtrer CRM par ${label}`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      pressedStyle={styles.pressed}
      style={[styles.statusChip, active && styles.statusChipActive]}
    >
      <Text style={[styles.statusChipText, active && styles.statusChipTextActive]}>{label}</Text>
    </ScalePressable>
  );
}
