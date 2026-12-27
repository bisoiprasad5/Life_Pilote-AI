import { ConfigService } from '@nestjs/config';

const DEV_FALLBACK_JWT_SECRET = 'dev_only_lifepilot_jwt_secret_change_in_production';

export function resolveJwtSecret(configService?: ConfigService): string {
  const configured =
    configService?.get<string>('JWT_SECRET') || process.env.JWT_SECRET;

  if (configured && configured.trim().length > 0) {
    return configured.trim();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'JWT_SECRET environment variable must be set in production mode.',
    );
  }

  return DEV_FALLBACK_JWT_SECRET;
}
