# WAOUH CONNECT - Mise en production iOS et Android

Application interne entreprise construite avec Expo + React Native + Supabase.

## Prerequis comptes

- Compte Expo (EAS) connecte: `npx eas login`
- Compte Apple Developer actif (99 USD/an)
- Compte Google Play Console actif (25 USD)
- Projet Supabase de production configure

## Prerequis techniques

1. Installer les dependances:

```bash
npm install
```

2. Verifier le code:

```bash
npm run lint
npm run typecheck
npm run go-live:preflight
```

3. Verifier les variables:
- `.env.production`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `APP_ENV=production`
- `EXPO_PUBLIC_APP_ENV=production`
- `EXPO_PUBLIC_PWA_URL` (URL web a partager)

## Build de distribution interne (testeurs)

### iOS + Android

```bash
npm run build:preview
```

- iOS: distribution via TestFlight interne
- Android: generation d'APK/AAB interne selon profil

## Build de production Store

### iOS (App Store)

```bash
npm run build:ios
```

### Android (Google Play)

```bash
npm run build:android
```

## Soumission stores

### iOS

```bash
npm run submit:ios
```

### Android

```bash
npm run submit:android
```

## Checklist avant publication

- SQL execute dans Supabase (voir `GO_LIVE_CHECKLIST.md`, incluant `waouh_tasks_multi_assign_setup.sql`, `waouh_daily_reports_activity_enhancement.sql`, `waouh_daily_report_reminders_setup.sql` et `waouh_crm_setup.sql`)
- Tous les comptes internes ont un `user_profiles` valide (user_id/company_id/role/is_active)
- Test multi-roles valide:
  - login
  - messages
  - taches
  - fichiers
  - notifications
  - work hub
  - crm
- Politique de confidentialite et support prepares pour les fiches store
- Captures ecran iOS et Android prêtes

## Infos de release deja configurees

- iOS bundle id: `com.waouh.connect`
- Android package: `com.waouh.connect`
- EAS profiles:
  - `preview`
  - `production`
  - `production-ios`
  - `production-android`

## Deploiement web PWA avec Vercel

1. Importer le repository dans Vercel.
2. Variables a renseigner dans Vercel (Environment Variables):
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_APP_ENV=production`
   - `EXPO_PUBLIC_PWA_URL` (URL Vercel de production)
3. Le projet contient deja:
   - `vercel.json` (build `npm run build:web`, output `dist`, rewrite SPA vers `index.html`)
   - script `npm run build:web`
4. Deployer:
   - chaque push genere une Preview URL
   - merge sur `master` publie en production
