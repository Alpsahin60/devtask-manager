const MIN_SECRET_LENGTH = 32;
const PLACEHOLDER = /change-this|your-super-secret|example/i;

/**
 * Refuses to start in production with missing, short or placeholder JWT
 * secrets. Anyone could forge valid tokens with the values from .env.example.
 */
export const assertSecureConfig = (env: NodeJS.ProcessEnv = process.env): void => {
  if (env.NODE_ENV !== 'production') return;

  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = env[name] ?? '';
    if (value.length < MIN_SECRET_LENGTH || PLACEHOLDER.test(value)) {
      throw new Error(`${name} must be a random value with at least ${MIN_SECRET_LENGTH} characters`);
    }
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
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
