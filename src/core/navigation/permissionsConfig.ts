import type { AppModuleKey, CompanyRole } from '../../types/auth';

export type RolePermissions = {
  modules: AppModuleKey[];
  navigation: AppModuleKey[];
};

export const moduleMeta: Record<AppModuleKey, { label: string }> = {
  dashboard: { label: 'Dashboard' },
  workhub: { label: 'Work Hub' },
  messages: { label: 'Messages' },
  tasks: { label: 'Taches' },
  files: { label: 'Fichiers' },
  reports: { label: 'Rapports' },
  admin_members: { label: 'Membres' },
  notifications: { label: 'Notifications' },
};

export const permissionsConfig: Record<CompanyRole, RolePermissions> = {
  super_admin: {
    modules: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
    navigation: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
  },
  directeur: {
    modules: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
    navigation: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
  },
  admin: {
    modules: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
    navigation: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'admin_members', 'notifications'],
  },
  designer: {
    modules: ['workhub', 'tasks', 'files', 'messages', 'notifications'],
    navigation: ['workhub', 'tasks', 'files', 'messages', 'notifications'],
  },
  commercial: {
    modules: ['workhub', 'tasks', 'messages', 'reports', 'notifications'],
    navigation: ['workhub', 'tasks', 'messages', 'reports', 'notifications'],
  },
  com_digital: {
    modules: ['workhub', 'messages', 'tasks', 'reports', 'files', 'notifications'],
    navigation: ['workhub', 'messages', 'tasks', 'reports', 'files', 'notifications'],
  },
  comptabilite: {
    modules: ['dashboard', 'workhub', 'reports', 'files', 'notifications'],
    navigation: ['dashboard', 'workhub', 'reports', 'files', 'notifications'],
  },
  achat_vente: {
    modules: ['workhub', 'tasks', 'files', 'reports', 'messages', 'notifications'],
    navigation: ['workhub', 'tasks', 'files', 'reports', 'messages', 'notifications'],
  },
  rh: {
    modules: ['dashboard', 'workhub', 'admin_members', 'reports', 'notifications', 'messages'],
    navigation: ['dashboard', 'workhub', 'admin_members', 'reports', 'notifications', 'messages'],
  },
};

export const canAccessModule = (role: CompanyRole | null, module: AppModuleKey): boolean => {
  if (!role) {
    return false;
  }

  return permissionsConfig[role].modules.includes(module);
};

export const getVisibleNavigation = (role: CompanyRole | null): AppModuleKey[] => {
  if (!role) {
    return [];
  }

  return permissionsConfig[role].navigation;
};

export const canManageTasks = (role: CompanyRole | null): boolean => {
  if (!role) {
    return false;
  }

  return (
    role === 'directeur' ||
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'com_digital' ||
    role === 'achat_vente' ||
    role === 'rh'
  );
};

export const canViewDashboardAnalytics = (role: CompanyRole | null): boolean => {
  if (!role) {
    return false;
  }

  return (
    role === 'directeur' ||
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'rh'
  );
};

export const canManageFiles = (role: CompanyRole | null): boolean => {
  if (!role) {
    return false;
  }

  return (
    role === 'directeur' ||
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'com_digital' ||
    role === 'achat_vente' ||
    role === 'rh'
  );
};
