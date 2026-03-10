type LoggerLevel = 'error' | 'warning' | 'info';

type LoggerContext = {
  module?: string;
  action?: string;
  userId?: string;
  companyId?: string;
  details?: Record<string, unknown>;
};

const APP_ENV = process.env.EXPO_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? 'development';

const formatPayload = (level: LoggerLevel, message: string, context?: LoggerContext) => ({
  level,
  message,
  env: APP_ENV,
  timestamp: new Date().toISOString(),
  context: context ?? {},
});

export function logError(message: string, context?: LoggerContext) {
  const payload = formatPayload('error', message, context);
  console.error('[WAOUH][ERROR]', payload);
}

export function logWarning(message: string, context?: LoggerContext) {
  const payload = formatPayload('warning', message, context);
  console.warn('[WAOUH][WARN]', payload);
}

export function logInfo(message: string, context?: LoggerContext) {
  const payload = formatPayload('info', message, context);

  // Keep production logs quieter while preserving warnings/errors.
  if (APP_ENV === 'production') {
    return;
  }

  console.info('[WAOUH][INFO]', payload);
}
