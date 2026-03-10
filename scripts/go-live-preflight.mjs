import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const errors = [];
const warnings = [];

const requiredSqlFiles = [
  'supabase/sql/waouh_enterprise_setup.sql',
  'supabase/sql/waouh_messages_setup.sql',
  'supabase/sql/waouh_tasks_setup.sql',
  'supabase/sql/waouh_tasks_multi_assign_setup.sql',
  'supabase/sql/waouh_files_setup.sql',
  'supabase/sql/waouh_notifications_setup.sql',
  'supabase/sql/waouh_daily_reports_setup.sql',
  'supabase/sql/waouh_daily_reports_activity_enhancement.sql',
  'supabase/sql/waouh_daily_report_reminders_setup.sql',
  'supabase/sql/waouh_roles_permissions_setup.sql',
  'supabase/sql/waouh_workhub_setup.sql',
  'supabase/sql/waouh_crm_setup.sql',
  'supabase/sql/waouh_production_hardening.sql',
  'supabase/sql/waouh_super_admin_setup.sql',
];

function readJson(relativePath) {
  const fullPath = path.join(projectRoot, relativePath);
  if (!fs.existsSync(fullPath)) {
    errors.push(`Fichier manquant: ${relativePath}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  } catch (error) {
    errors.push(`JSON invalide dans ${relativePath}: ${error instanceof Error ? error.message : 'erreur inconnue'}`);
    return null;
  }
}

function checkSqlFiles() {
  for (const relativePath of requiredSqlFiles) {
    if (!fs.existsSync(path.join(projectRoot, relativePath))) {
      errors.push(`Script SQL manquant: ${relativePath}`);
    }
  }
}

function parseEnvFile(relativePath) {
  const fullPath = path.join(projectRoot, relativePath);
  if (!fs.existsSync(fullPath)) {
    errors.push(`Fichier env manquant: ${relativePath}`);
    return new Map();
  }
  const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
  const envMap = new Map();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const index = line.indexOf('=');
    if (index <= 0) {
      warnings.push(`Ligne env ignoree (format invalide): "${line}"`);
      continue;
    }
    const key = line.slice(0, index).trim();
    const value = line.slice(index + 1).trim();
    envMap.set(key, value);
  }
  return envMap;
}

function checkEnvironment() {
  const env = parseEnvFile('.env.production');
  const required = [
    'EXPO_PUBLIC_SUPABASE_URL',
    'EXPO_PUBLIC_SUPABASE_ANON_KEY',
    'APP_ENV',
    'EXPO_PUBLIC_APP_ENV',
    'EXPO_PUBLIC_PWA_URL',
  ];

  for (const key of required) {
    const value = env.get(key);
    if (!value) {
      errors.push(`Variable manquante dans .env.production: ${key}`);
      continue;
    }
    if (value.includes('your-') || value.includes('example') || value.includes('placeholder')) {
      errors.push(`Variable ${key} semble etre un placeholder`);
    }
  }

  if (env.get('APP_ENV') !== 'production') {
    errors.push('APP_ENV doit etre defini a production dans .env.production');
  }
  if (env.get('EXPO_PUBLIC_APP_ENV') !== 'production') {
    errors.push('EXPO_PUBLIC_APP_ENV doit etre defini a production dans .env.production');
  }
}

function checkAppJson() {
  const appJson = readJson('app.json');
  if (!appJson?.expo) {
    return;
  }
  const expoConfig = appJson.expo;
  if (!expoConfig.ios?.bundleIdentifier) {
    errors.push('app.json: ios.bundleIdentifier manquant');
  }
  if (!expoConfig.android?.package) {
    errors.push('app.json: android.package manquant');
  }
  if (!expoConfig.updates?.url) {
    warnings.push('app.json: updates.url manquant (recommande pour OTA)');
  }
}

function checkEasJson() {
  const easJson = readJson('eas.json');
  if (!easJson?.build?.production) {
    errors.push('eas.json: profil build.production manquant');
    return;
  }
  const productionEnv = easJson.build.production.env ?? {};
  if (productionEnv.APP_ENV !== 'production') {
    errors.push('eas.json: build.production.env.APP_ENV doit etre "production"');
  }
  if (productionEnv.EXPO_PUBLIC_APP_ENV !== 'production') {
    errors.push('eas.json: build.production.env.EXPO_PUBLIC_APP_ENV doit etre "production"');
  }
}

checkSqlFiles();
checkEnvironment();
checkAppJson();
checkEasJson();

if (warnings.length > 0) {
  console.log('\nAvertissements:');
  for (const warning of warnings) {
    console.log(`- ${warning}`);
  }
}

if (errors.length > 0) {
  console.log('\nEchecs preflight go-live:');
  for (const error of errors) {
    console.log(`- ${error}`);
  }
  process.exit(1);
}

console.log('\nPreflight go-live OK: prerequis critiques valides.');
