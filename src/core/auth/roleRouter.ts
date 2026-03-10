import type { AppModuleKey, CompanyRole } from '../../types/auth';

export type RoleInterface = {
  modules: AppModuleKey[];
  businessAreas: string[];
};

const roleInterfaces: Record<CompanyRole, RoleInterface> = {
  super_admin: {
    modules: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'],
    businessAreas: ['administration globale', 'securite', 'gouvernance'],
  },
  directeur: {
    modules: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'],
    businessAreas: ['direction', 'pilotage global'],
  },
  admin: {
    modules: ['dashboard', 'workhub', 'admin_members', 'tasks', 'messages', 'files', 'crm', 'notifications'],
    businessAreas: ['administration'],
  },
  designer: {
    modules: ['dashboard', 'workhub', 'tasks', 'files', 'messages', 'crm', 'notifications'],
    businessAreas: ['production design'],
  },
  commercial: {
    modules: ['dashboard', 'workhub', 'tasks', 'messages', 'crm', 'notifications'],
    businessAreas: ['ventes'],
  },
  com_digital: {
    modules: ['dashboard', 'workhub', 'messages', 'files', 'crm', 'notifications'],
    businessAreas: ['communication'],
  },
  rh: {
    modules: ['dashboard', 'workhub', 'admin_members', 'crm', 'notifications'],
    businessAreas: ['gestion employes'],
  },
  achat_vente: {
    modules: ['dashboard', 'workhub', 'reports', 'tasks', 'crm', 'notifications'],
    businessAreas: ['achats et ventes'],
  },
  comptabilite: {
    modules: ['dashboard', 'workhub', 'reports', 'crm', 'notifications'],
    businessAreas: ['finances'],
  },
};

export function getInterfaceByRole(role: CompanyRole | null): RoleInterface {
  if (!role) {
    return { modules: [], businessAreas: [] };
  }

  return roleInterfaces[role];
}
