import React, { ReactNode, useEffect, useRef } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { metrics } from '../theme/metrics';
import type { AppModuleKey, CompanyRole } from '../../types/auth';
import { ROLE_LABELS } from '../../types/auth';
import { useAuthStore } from '../../store/authStore';
import { NotificationBell } from '../../modules/notifications/NotificationBell';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { canAccessModule } from '../permissions/permissionService';

type AppLayoutProps = {
  children: ReactNode;
  currentModule: AppModuleKey;
  onNavigate: (module: AppModuleKey) => void;
  currentSectionKey?: SidebarItem['key'];
};

export function AppLayout({ children, currentModule, onNavigate, currentSectionKey }: AppLayoutProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const role = useAuthStore((state) => state.role);
  const { width } = useWindowDimensions();
  const compactSidebar = width < 980;
  const fadeIn = useRef(new Animated.Value(0)).current;
  const slideIn = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeIn, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideIn, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeIn, slideIn]);

  const sidebarItems = getSidebarItems(role).filter((item) => {
    if (item.key === 'profile' || item.key === 'dashboard') {
      return true;
    }

    return canAccessModule(role, item.targetModule);
  });
  const headerMeta = getHeaderMeta(currentModule, currentSectionKey);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <View style={styles.erpRoot}>
        <Animated.View style={[styles.sidebar, compactSidebar && styles.sidebarCompact, { opacity: fadeIn, transform: [{ translateY: slideIn }] }]}>
          <Text style={styles.sidebarTitle}>{compactSidebar ? 'WC' : 'WAOUH CONNECT'}</Text>
          {!compactSidebar ? <Text style={styles.sidebarSubtitle}>{role ? ROLE_LABELS[role] : 'Espace interne'}</Text> : null}

          <View style={styles.sidebarItems}>
            {sidebarItems.map((item) => {
              const isActive = currentSectionKey
                ? item.key === currentSectionKey
                : (item.targetModule && item.targetModule === currentModule) ||
                  (item.key === 'notifications' && currentModule === 'dashboard');

              return (
                <Pressable
                  accessibilityLabel={`Ouvrir ${item.label}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  key={item.key}
                  onPress={() => {
                    if (item.key === 'notifications') {
                      navigation.navigate('NotificationsList');
                      return;
                    }

                    if (item.key === 'users') {
                      navigation.navigate('Users');
                      return;
                    }

                    if (item.key === 'workhub') {
                      navigation.navigate('WorkHub');
                      return;
                    }

                    if (item.key === 'reports') {
                      navigation.navigate('DailyReportsList');
                      return;
                    }

                    if (item.key === 'finance') {
                      navigation.navigate('Finance');
                      return;
                    }

                    if (item.key === 'crm') {
                      navigation.navigate('Crm');
                      return;
                    }

                    if (item.key === 'profile') {
                      navigation.navigate('Profile');
                      return;
                    }

                    onNavigate(item.targetModule);
                  }}
                  style={({ pressed }) => [styles.sidebarButton, isActive && styles.sidebarButtonActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.sidebarButtonText, compactSidebar && styles.sidebarButtonTextCompact, isActive && styles.sidebarButtonTextActive]}>
                    {compactSidebar ? item.label.slice(0, 3).toUpperCase() : item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>

        <View style={styles.mainColumn}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={styles.title}>{headerMeta.title}</Text>
              <Text style={styles.headerBreadcrumb}>WAOUH CONNECT / {headerMeta.breadcrumb}</Text>
            </View>
            <View style={styles.headerRight}>
              <Text style={styles.headerTag}>{role ? ROLE_LABELS[role] : 'Espace interne'}</Text>
              <NotificationBell onPress={() => navigation.navigate('NotificationsList')} />
            </View>
          </View>

          <View style={styles.content}>{children}</View>
        </View>
      </View>
    </SafeAreaView>
  );
}

type SidebarItem = {
  key: 'dashboard' | 'workhub' | 'messages' | 'tasks' | 'files' | 'users' | 'reports' | 'finance' | 'crm' | 'notifications' | 'profile';
  label: string;
  targetModule: AppModuleKey;
};

const allSidebarItems: SidebarItem[] = [
  { key: 'dashboard', label: 'Dashboard', targetModule: 'dashboard' },
  { key: 'workhub', label: 'Work Hub', targetModule: 'workhub' },
  { key: 'messages', label: 'Messages', targetModule: 'messages' },
  { key: 'tasks', label: 'Tasks', targetModule: 'tasks' },
  { key: 'files', label: 'Files', targetModule: 'files' },
  { key: 'users', label: 'Users', targetModule: 'admin_members' },
  { key: 'reports', label: 'Rapports', targetModule: 'reports' },
  { key: 'finance', label: 'Finance', targetModule: 'reports' },
  { key: 'crm', label: 'CRM', targetModule: 'crm' },
  { key: 'notifications', label: 'Notifications', targetModule: 'notifications' },
  { key: 'profile', label: 'Profile', targetModule: 'dashboard' },
];

const roleSidebarMap: Record<CompanyRole, SidebarItem['key'][]> = {
  super_admin: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'users', 'reports', 'finance', 'crm', 'notifications', 'profile'],
  directeur: ['dashboard', 'workhub', 'messages', 'tasks', 'files', 'users', 'reports', 'finance', 'crm', 'notifications', 'profile'],
  admin: ['dashboard', 'workhub', 'users', 'tasks', 'messages', 'files', 'reports', 'crm', 'notifications', 'profile'],
  designer: ['dashboard', 'workhub', 'tasks', 'files', 'messages', 'reports', 'crm', 'notifications', 'profile'],
  commercial: ['dashboard', 'workhub', 'tasks', 'messages', 'reports', 'crm', 'notifications', 'profile'],
  com_digital: ['dashboard', 'workhub', 'messages', 'files', 'reports', 'crm', 'notifications', 'profile'],
  rh: ['dashboard', 'workhub', 'users', 'reports', 'crm', 'notifications', 'profile'],
  achat_vente: ['dashboard', 'workhub', 'tasks', 'reports', 'finance', 'crm', 'notifications', 'profile'],
  comptabilite: ['dashboard', 'workhub', 'reports', 'finance', 'crm', 'notifications', 'profile'],
};

const sectionLabelMap: Record<SidebarItem['key'], string> = {
  dashboard: 'Dashboard',
  workhub: 'Work Hub',
  messages: 'Messagerie',
  tasks: 'Taches',
  files: 'Fichiers',
  users: 'Utilisateurs',
  reports: 'Rapports',
  finance: 'Finance',
  crm: 'CRM',
  notifications: 'Notifications',
  profile: 'Profil',
};

function getHeaderMeta(currentModule: AppModuleKey, currentSectionKey?: SidebarItem['key']) {
  if (currentSectionKey) {
    const sectionLabel = sectionLabelMap[currentSectionKey] ?? 'Espace';
    return {
      title: sectionLabel,
      breadcrumb: sectionLabel,
    };
  }

  const byModule: Partial<Record<AppModuleKey, string>> = {
    dashboard: 'Dashboard',
    workhub: 'Work Hub',
    messages: 'Messagerie',
    tasks: 'Taches',
    files: 'Fichiers',
    reports: 'Rapports',
    crm: 'CRM',
    admin_members: 'Utilisateurs',
  };

  const label = byModule[currentModule] ?? 'Espace';
  return {
    title: label,
    breadcrumb: label,
  };
}

function getSidebarItems(role: CompanyRole | null): SidebarItem[] {
  if (!role) {
    return allSidebarItems.filter((item) => item.key === 'dashboard' || item.key === 'profile');
  }

  const allowedKeys = new Set(roleSidebarMap[role]);
  return allSidebarItems.filter((item) => allowedKeys.has(item.key));
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  erpRoot: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    width: 220,
    backgroundColor: colors.surface,
    borderRightColor: colors.border,
    borderRightWidth: 1,
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: metrics.spacing.md,
    gap: metrics.spacing.xs,
    shadowColor: '#7A1D25',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 4,
  },
  sidebarCompact: {
    width: 84,
    paddingHorizontal: 8,
  },
  sidebarTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  sidebarSubtitle: {
    color: colors.mutedText,
    fontSize: 12,
    marginBottom: metrics.spacing.xs,
  },
  sidebarItems: {
    gap: metrics.spacing.xs,
  },
  sidebarButton: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderRadius: metrics.radius.md,
    borderWidth: 1,
    paddingHorizontal: metrics.spacing.sm,
    paddingVertical: metrics.spacing.sm,
  },
  sidebarButtonActive: {
    backgroundColor: '#FCE8EA',
    borderColor: '#D95360',
  },
  sidebarButtonText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'left',
  },
  sidebarButtonTextCompact: {
    fontSize: 11,
    textAlign: 'center',
  },
  sidebarButtonTextActive: {
    color: colors.primary,
  },
  mainColumn: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: metrics.spacing.md,
    paddingVertical: metrics.spacing.sm,
  },
  headerLeft: {
    gap: 2,
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  headerBreadcrumb: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  headerTag: {
    color: colors.mutedText,
    fontWeight: '600',
  },
  headerRight: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: metrics.spacing.sm,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.985 }],
  },
  content: {
    flex: 1,
    padding: metrics.spacing.md,
    backgroundColor: colors.background,
    width: '100%',
    maxWidth: metrics.contentMaxWidth,
    alignSelf: 'center',
  },
});
