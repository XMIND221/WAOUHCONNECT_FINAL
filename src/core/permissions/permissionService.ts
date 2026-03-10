import { useQuery } from '@tanstack/react-query';
import { getInterfaceByRole } from '../auth/roleRouter';
import type { AppModuleKey, CompanyRole } from '../../types/auth';
import { supabase } from '../supabase/client';
import { logWarning } from '../logger/errorLogger';

type PermissionMap = Record<AppModuleKey, { can_read: boolean; can_write: boolean }>;

const ALL_MODULES: AppModuleKey[] = ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members', 'notifications'];
const NAVIGATION_MODULES: AppModuleKey[] = ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'reports', 'crm', 'admin_members'];

const rolePermissionsCache = new Map<CompanyRole, PermissionMap>();
const createEmptyPermissionMap = (): PermissionMap =>
  ALL_MODULES.reduce(
    (acc, module) => {
      acc[module] = { can_read: false, can_write: false };
      return acc;
    },
    {} as PermissionMap,
  );

const buildPermissionMap = (role: CompanyRole): PermissionMap => {
  const base = createEmptyPermissionMap();

  const roleInterface = getInterfaceByRole(role);
  roleInterface.modules.forEach((module) => {
    base[module] = { can_read: true, can_write: true };
  });

  if (role !== 'super_admin' && role !== 'directeur' && role !== 'admin' && role !== 'rh') {
    base.admin_members = { can_read: false, can_write: false };
  }

  if (role !== 'super_admin' && role !== 'directeur' && role !== 'admin') {
    base.dashboard.can_write = false;
  }

  return base;
};

export async function fetchRolePermissions(role: CompanyRole): Promise<PermissionMap> {
  const fallbackPermissions = buildPermissionMap(role);

  try {
    const { data: roleRow, error: roleError } = await supabase.from('roles').select('id').eq('name', role).maybeSingle();

    if (roleError) {
      throw roleError;
    }

    if (!roleRow?.id) {
      return fallbackPermissions;
    }

    const { data, error } = await supabase
      .from('role_permissions')
      .select('module,can_read,can_write')
      .eq('role_id', roleRow.id);

    if (error) {
      throw error;
    }

    const permissions = fallbackPermissions;
    (data ?? []).forEach((row) => {
      const moduleName = row.module as AppModuleKey;
      if (!ALL_MODULES.includes(moduleName)) {
        return;
      }
      permissions[moduleName] = {
        can_read: Boolean(row.can_read),
        can_write: Boolean(row.can_write),
      };
    });

    return permissions;
  } catch (error) {
    logWarning('Role permissions fallback on static map', {
      module: 'permissions',
      action: 'fetchRolePermissions',
      details: {
        role,
        errorMessage: error instanceof Error ? error.message : String(error),
      },
    });
    return fallbackPermissions;
  }
}

export function useRolePermissions(role: CompanyRole | null) {
  return useQuery({
    queryKey: ['role-permissions', role],
    enabled: Boolean(role),
    queryFn: async () => {
      if (!role) {
        return null;
      }
      const permissions = await fetchRolePermissions(role);
      rolePermissionsCache.set(role, permissions);
      return permissions;
    },
  });
}

const getPermissionsForRole = (role: CompanyRole | null): PermissionMap | null => {
  if (!role) {
    return null;
  }
  return rolePermissionsCache.get(role) ?? buildPermissionMap(role);
};

export function canAccessModule(role: CompanyRole | null, module: AppModuleKey): boolean {
  const permissions = getPermissionsForRole(role);
  if (!permissions) {
    return false;
  }
  return permissions[module].can_read;
}

export function canWriteModule(role: CompanyRole | null, module: AppModuleKey): boolean {
  const permissions = getPermissionsForRole(role);
  if (!permissions) {
    return false;
  }
  return permissions[module].can_write;
}

export function getVisibleModules(role: CompanyRole | null): AppModuleKey[] {
  const permissions = getPermissionsForRole(role);
  if (!permissions) {
    return [];
  }
  return NAVIGATION_MODULES.filter((module) => permissions[module].can_read);
}

export function canViewDashboardAnalytics(role: CompanyRole | null): boolean {
  return canWriteModule(role, 'dashboard');
}

export function canManageTasks(role: CompanyRole | null): boolean {
  return canWriteModule(role, 'tasks');
}

export function canManageFiles(role: CompanyRole | null): boolean {
  return canWriteModule(role, 'files');
}

export function canViewReportsOverview(role: CompanyRole | null): boolean {
  return canReadAny(role, ['reports', 'admin_members']);
}

function canReadAny(role: CompanyRole | null, modules: AppModuleKey[]): boolean {
  return modules.some((module) => canAccessModule(role, module));
}
