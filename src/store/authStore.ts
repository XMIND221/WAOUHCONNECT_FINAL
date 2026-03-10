import { create } from 'zustand';
import { supabase } from '../core/supabase/client';
import { normalizeCompanyRole, type AuthSession, type AuthUser, type CompanyRole, type UserProfile } from '../types/auth';

type AuthStore = {
  user: AuthUser;
  session: AuthSession;
  profile: UserProfile | null;
  role: CompanyRole | null;
  company_id: string | null;
  companyId: string | null;
  profileMissing: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthSession>;
  logout: () => Promise<void>;
  restoreSession: () => Promise<void>;
  setSession: (session: AuthSession) => Promise<void>;
  refreshProfile: () => Promise<void>;
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  session: null,
  profile: null,
  role: null,
  company_id: null,
  companyId: null,
  profileMissing: false,
  loading: true,

  setSession: async (session) => {
    const loadProfile = async (userId: string, userEmail?: string | null) => {
      if (userEmail) {
        const normalizedEmail = userEmail.trim().toLowerCase();
        const { data, error } = await supabase
          .from('user_profiles')
          .select('id,user_id,email,full_name,company_id,role,is_active,created_at')
          .ilike('email', normalizedEmail)
          .maybeSingle();

        if (error) {
          throw error;
        }

        if (data) {
          return data;
        }
      }

      const { data, error } = await supabase
        .from('user_profiles')
        .select('id,user_id,email,full_name,company_id,role,is_active,created_at')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error('Aucun profil user_profiles associe a ce compte.');
      }

      return data;
    };

    const clearAuthState = () =>
      set({
        session: null,
        user: null,
        profile: null,
        role: null,
        company_id: null,
        companyId: null,
        profileMissing: false,
        loading: false,
      });

    if (!session) {
      clearAuthState();
      return;
    }

    set({
      session,
      user: session.user,
      loading: true,
    });

    try {
      const data = await loadProfile(session.user.id, session.user.email);
      const normalizedRole = normalizeCompanyRole(data.role);

      if (!normalizedRole) {
        throw new Error('Role utilisateur invalide.');
      }

      if (!data.is_active) {
        throw new Error('Votre compte entreprise est desactive.');
      }

      set({
        session,
        user: session.user,
        profile: {
          ...data,
          email: data.email ?? session.user.email ?? null,
          full_name: data.full_name ?? null,
          role: normalizedRole,
        },
        role: normalizedRole,
        company_id: data.company_id,
        companyId: data.company_id,
        profileMissing: false,
        loading: false,
      });
    } catch (error) {
      set({
        profile: null,
        role: null,
        company_id: null,
        companyId: null,
        profileMissing: true,
        loading: false,
      });
      return;
    }
  },

  refreshProfile: async () => {
    const session = useAuthStore.getState().session;
    if (!session) {
      return;
    }

    await useAuthStore.getState().setSession(session);
  },

  restoreSession: async () => {
    set({ loading: true });
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      set({
        session: null,
        user: null,
        profile: null,
        role: null,
        company_id: null,
        companyId: null,
        profileMissing: false,
        loading: false,
      });
      throw error;
    }

    await useAuthStore.getState().setSession(data.session ?? null);
  },

  login: async (email, password) => {
    set({ loading: true });
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password,
    });

    if (error) {
      set({ loading: false });
      throw error;
    }

    if (!data.session) {
      set({ loading: false });
      throw new Error('Session non disponible apres connexion.');
    }

    await useAuthStore.getState().setSession(data.session);

    return data.session ?? null;
  },

  logout: async () => {
    set({ loading: true });
    const { error } = await supabase.auth.signOut();

    if (error) {
      set({ loading: false });
      throw error;
    }

    set({
      session: null,
      user: null,
      profile: null,
      role: null,
      company_id: null,
      companyId: null,
      profileMissing: false,
      loading: false,
    });
  },
}));
