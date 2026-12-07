import { isIP } from "node:net";
import { z } from "zod";

const value = z.string().trim().min(1);
const secret = z.string().min(1);
const port = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(65535));
const webUrl = z.url({ protocol: /^https?$/ });
const appOrigin = webUrl.pipe(z.string().refine((input) => {
  const url = new URL(input);
  return !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
}));
const callbackUrl = webUrl.pipe(z.string().refine((input) => {
  const url = new URL(input);
  return !url.username && !url.password && url.pathname === "/google-callback" && !url.search && !url.hash;
}));

const databaseSchema = z.object({
  DB_HOST: value,
  DB_PORT: port,
  DB_NAME: z.string().regex(/^[a-zA-Z0-9_]+$/),
  DB_USER: value,
  DB_PASSWORD: secret,
  DB_SOCKET_PATH: z.string().startsWith("/").optional(),
});

const googleSchema = z.object({
  GOOGLE_CLIENT_ID: value,
  GOOGLE_CLIENT_SECRET: secret,
  GOOGLE_REDIRECT_URI: callbackUrl,
});

const smtpSchema = z.object({
  SMTP_HOST: value,
  SMTP_PORT: port,
  SMTP_USERNAME: value,
  SMTP_PASSWORD: secret,
  MAIL_FROM: z.email(),
  MAIL_FROM_NAME: value.optional(),
});

const stripePrice = z.string().regex(/^price_[A-Za-z0-9_]+$/);
const stripeSchema = z.object({
  STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk)_test_[A-Za-z0-9]+$/),
  STRIPE_WEBHOOK_SECRET: z.string().regex(/^whsec_[A-Za-z0-9]+$/),
  STRIPE_PRICE_PRO_MONTHLY: stripePrice,
  STRIPE_PRICE_PRO_YEARLY: stripePrice,
  STRIPE_PRICE_ULTRA_MONTHLY: stripePrice,
  STRIPE_PRICE_ULTRA_YEARLY: stripePrice,
});

export function isLocalHost(host: string) {
  const name = host.toLowerCase().replace(/\.$/, "");
  return name === "localhost" || name.endsWith(".localhost") || /^127\./.test(name) ||
    ["0.0.0.0", "::1", "[::1]", "::", "[::]"].includes(name);
}

function parseGroup<T extends z.ZodType>(
  name: string,
  schema: T,
  input: Record<string, string | undefined>,
): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const keys = [...new Set(result.error.issues.map(({ path }) => path.join(".") || name))];
  throw new Error(`Invalid server configuration (${name}): ${keys.join(", ")}`);
}

function optionalGroup<T extends z.ZodType>(
  name: string,
  schema: T,
  input: Record<string, string | undefined>,
): z.output<T> | undefined {
  if (Object.values(input).every((entry) => entry === undefined)) return undefined;
  return parseGroup(name, schema, input);
}

export function readServerConfig(env: NodeJS.ProcessEnv) {
  const hostedMvp = env.STUDYTRACK_HOSTED_MVP === "1" ||
    (env.VERCEL === "1" && env.VERCEL_ENV !== "development");
  if (env.STUDYTRACK_LOCAL_DEVELOPMENT === "1" && (hostedMvp || env.NODE_ENV === "production")) {
    throw new Error("Invalid server configuration: the development launcher cannot run in production");
  }
  if (hostedMvp && env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
    throw new Error("Invalid server configuration: hosted TLS verification must be enabled");
  }
  const setting = (key: string) => {
    const entry = env[key];
    return entry?.trim() ? entry : undefined;
  };

  const { APP_URL: appUrl } = parseGroup("application", z.object({
    APP_URL: appOrigin.optional(),
  }), { APP_URL: setting("APP_URL") });

  const database = optionalGroup("database", databaseSchema, {
    DB_HOST: setting("DB_HOST"),
    DB_PORT: setting("DB_PORT"),
    DB_NAME: setting("DB_NAME"),
    DB_USER: setting("DB_USER"),
    DB_PASSWORD: setting("DB_PASSWORD"),
    DB_SOCKET_PATH: setting("DB_SOCKET_PATH"),
  });

  const google = optionalGroup("Google OAuth", googleSchema, {
    GOOGLE_CLIENT_ID: setting("GOOGLE_CLIENT_ID"),
    GOOGLE_CLIENT_SECRET: setting("GOOGLE_CLIENT_SECRET"),
    GOOGLE_REDIRECT_URI: setting("GOOGLE_REDIRECT_URI"),
  });

  const smtp = optionalGroup("SMTP", smtpSchema, {
    SMTP_HOST: setting("SMTP_HOST"),
    SMTP_PORT: setting("SMTP_PORT"),
    SMTP_USERNAME: setting("SMTP_USERNAME"),
    SMTP_PASSWORD: setting("SMTP_PASSWORD"),
    MAIL_FROM: setting("MAIL_FROM"),
    MAIL_FROM_NAME: setting("MAIL_FROM_NAME"),
  });

  const stripe = optionalGroup("Stripe", stripeSchema, {
    STRIPE_SECRET_KEY: setting("STRIPE_SECRET_KEY"),
    STRIPE_WEBHOOK_SECRET: setting("STRIPE_WEBHOOK_SECRET"),
    STRIPE_PRICE_PRO_MONTHLY: setting("STRIPE_PRICE_PRO_MONTHLY"),
    STRIPE_PRICE_PRO_YEARLY: setting("STRIPE_PRICE_PRO_YEARLY"),
    STRIPE_PRICE_ULTRA_MONTHLY: setting("STRIPE_PRICE_ULTRA_MONTHLY"),
    STRIPE_PRICE_ULTRA_YEARLY: setting("STRIPE_PRICE_ULTRA_YEARLY"),
  });

  if (stripe) {
    if (!appUrl || !database) throw new Error("Invalid server configuration (Stripe): APP_URL and database required");
    if (new Set([stripe.STRIPE_PRICE_PRO_MONTHLY, stripe.STRIPE_PRICE_PRO_YEARLY,
      stripe.STRIPE_PRICE_ULTRA_MONTHLY, stripe.STRIPE_PRICE_ULTRA_YEARLY]).size !== 4) {
      throw new Error("Invalid server configuration (Stripe): price IDs must be distinct");
    }
  }

  const authSecret = setting("AUTH_SECRET");
  if (authSecret) {
    parseGroup("identity", z.object({
      AUTH_SECRET: z.string().regex(/^[a-fA-F0-9]{64}$/),
      APP_URL: appOrigin,
    }), { AUTH_SECRET: authSecret, APP_URL: appUrl });

    if (!database) throw new Error("Invalid server configuration (identity): database");
    const origin = new URL(appUrl!);
    if (origin.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) {
      throw new Error("Invalid server configuration (identity): APP_URL must use HTTPS");
    }
  }
  if (Boolean(database) !== Boolean(authSecret)) {
    throw new Error("Invalid server configuration (identity): DB settings and AUTH_SECRET are required together");
  }
  if (google && (!appUrl || !authSecret || google.GOOGLE_REDIRECT_URI !== new URL("/google-callback", appUrl).href)) {
    throw new Error("Invalid server configuration (Google OAuth): identity and matching callback required");
  }

  if (hostedMvp) {
    if (!appUrl || !appUrl.startsWith("https://") || isLocalHost(new URL(appUrl).hostname)) {
      throw new Error("Invalid server configuration (hosted MVP): APP_URL requires a public HTTPS origin");
    }
    if (!database || database.DB_SOCKET_PATH || isLocalHost(database.DB_HOST) || isIP(database.DB_HOST) || !authSecret) {
      throw new Error("Invalid server configuration (hosted MVP): remote MySQL DNS hostname over TCP and AUTH_SECRET are required");
    }
    if (!google || !smtp || isLocalHost(smtp.SMTP_HOST) || ![465, 587].includes(smtp.SMTP_PORT)) {
      throw new Error("Invalid server configuration (hosted MVP): Google OAuth and external TLS SMTP on port 465 or 587 are required");
    }
    if (stripe) throw new Error("Invalid server configuration (hosted MVP): leave Stripe settings empty for the free release");
  }

  return { appUrl, database, google, smtp, stripe, authSecret, hostedMvp };
}
