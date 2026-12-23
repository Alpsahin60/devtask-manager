const MIN_SECRET_LENGTH = 32;
// Only these two names relax the rules. A missing or misspelled NODE_ENV must
// not switch the protection off.
export const isProduction = (env: NodeJS.ProcessEnv = process.env): boolean =>
  env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test';

const PLACEHOLDER = /change-this|your-super-secret|example/i;

/**
 * Refuses to start in production with missing, short or placeholder JWT
 * secrets or without a proxy setting. Anyone could forge valid tokens with the values from .env.example.
 */
export const assertSecureConfig = (env: NodeJS.ProcessEnv = process.env): void => {
  if (!isProduction(env)) return;

  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = env[name] ?? '';
    if (value.length < MIN_SECRET_LENGTH || PLACEHOLDER.test(value)) {
      throw new Error(`${name} must be a random value with at least ${MIN_SECRET_LENGTH} characters`);
    }
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  }
  // Without the right value all visitors behind a proxy share one rate limit.
  if (!/^\d+$/.test(env.TRUST_PROXY ?? '')) {
    throw new Error('TRUST_PROXY must be set to the number of reverse proxies (0 for none)');
  }
};

/**
 * Number of trusted reverse proxies. Needed so that rate limits and the
 * security log see the real client IP. 0 means no proxy is trusted.
 */
export const trustedProxyHops = (env: NodeJS.ProcessEnv = process.env): number => {
  const hops = Number(env.TRUST_PROXY ?? 0);
  return Number.isInteger(hops) && hops > 0 ? hops : 0;
};

export const adminEmails = (env: NodeJS.ProcessEnv = process.env): string[] =>
  (env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
