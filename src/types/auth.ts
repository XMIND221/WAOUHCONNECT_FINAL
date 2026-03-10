import type { Session, User } from '@supabase/supabase-js';

export type AuthUser = User | null;
export type AuthSession = Session | null;

export type LoginInput = {
  email: string;
  password: string;
};

export const COMPANY_ROLES = [
  'super_admin',
  'directeur',
  'admin',
  'designer',
  'commercial',
  'com_digital',
  'comptabilite',
  'achat_vente',
  'rh',
] as const;

export type CompanyRole = (typeof COMPANY_ROLES)[number];

export type Company = {
  id: string;
  name: string;
  slug: string;
  created_at: string;
};

export type UserProfile = {
  id: string;
  user_id: string;
  email: string | null;
  full_name: string | null;
  company_id: string;
  role: CompanyRole;
  is_active: boolean;
  created_at: string;
};

export type AppModuleKey =
  | 'dashboard'
  | 'workhub'
  | 'messages'
  | 'tasks'
  | 'files'
  | 'reports'
  | 'crm'
  | 'admin_members'
  | 'notifications';

export const ROLE_LABELS: Record<CompanyRole, string> = {
  super_admin: 'Super Admin',
  directeur: 'Directeur',
  admin: 'Admin',
  designer: 'Designer',
  commercial: 'Commercial',
  com_digital: 'Com Digital',
  comptabilite: 'Comptabilite',
  achat_vente: 'Achat Vente',
  rh: 'Ressources Humaines',
};

export const isCompanyRole = (value: string): value is CompanyRole => {
  return COMPANY_ROLES.includes(value as CompanyRole);
};

const LEGACY_ROLE_ALIASES: Record<string, CompanyRole> = {
  directeur_general: 'directeur',
  responsable_com_digital: 'com_digital',
  communication_digital: 'com_digital',
  responsable_achat_vente: 'achat_vente',
  ressources_humaines: 'rh',
};

export const normalizeCompanyRole = (value: string): CompanyRole | null => {
  const normalized = value.trim().toLowerCase();

  if (isCompanyRole(normalized)) {
    return normalized;
  }

  return LEGACY_ROLE_ALIASES[normalized] ?? null;
};
