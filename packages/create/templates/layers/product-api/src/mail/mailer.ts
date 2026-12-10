import { readFile, stat } from "node:fs/promises";
import {
  type Address,
  createConsoleMailer,
  type Mailer,
  type MailMessage,
  MailRefused,
} from "@softistx/mail";
import { createBumailMailer } from "@softistx/mail-bumail";
import { createSmtpMailer } from "@softistx/mail-smtp";

type Source = Readonly<Record<string, string | undefined>>;

/** Which transport this process sends through. */
export type MailKind = "bumail" | "smtp" | "console" | "disabled";

export type ConfiguredMailer = { mailer: Mailer; kind: MailKind };

/** What `mailerOf` reads from outside the process: replaceable in a spec. */
export type MailDeps = {
  /** The key file's mode and content. */
  file?: {
    mode: (path: string) => Promise<number>;
    text: (path: string) => Promise<string>;
  };
  /** nodemailer's `createTransport`, loaded only when SMTP is used. */
  transporter?: (
    url: string,
  ) => Promise<Parameters<typeof createSmtpMailer>[0]["transporter"]>;
  /** A start-up warning. */
  warn?: (line: string) => void;
};

const KEY_SHAPE = /^bumail_[A-Za-z0-9_-]{8,}$/;

const files: NonNullable<MailDeps["file"]> = {
  mode: async (path) => (await stat(path)).mode,
  text: (path) => readFile(path, "utf8"),
};

const nodemailer: NonNullable<MailDeps["transporter"]> = async (url) => {
  const { createTransport } = await import("nodemailer");
  return createTransport(url);
};

function setting(env: Source, name: string): string | undefined {
  const value = env[name]?.trim();
  return value ? value : undefined;
}

/** `MAIL_FROM` as an address: `noreply@acme.test` or `Acme <noreply@acme.test>`. */
function fromOf(env: Source): Address {
  const from = setting(env, "MAIL_FROM");
  if (from === undefined) {
    throw new Error("MAIL_FROM is required with BUMAIL_KEY_FILE or MAIL_URL.");
  }
  const named = /^(.+?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(from);
  if (named?.[1] && named[2]) {
    return { name: named[1].replace(/^"|"$/g, ""), address: named[2] };
  }
  if (!/^[^<>\s]+@[^<>\s]+$/.test(from)) {
    throw new Error("MAIL_FROM must be an address or `Name <address>`.");
  }
  return from;
}

/**
 * The bumail service key: read from a secret file only the process's owner
 * reads, and checked for its shape. The key is never logged, and no message
 * here carries it.
 */
async function bumailKeyOf(path: string, io: NonNullable<MailDeps["file"]>) {
  let mode: number;
  try {
    mode = await io.mode(path);
  } catch {
    throw new Error("BUMAIL_KEY_FILE cannot be read: the file is missing.");
  }
  if (process.platform !== "win32" && (mode & 0o077) !== 0) {
    throw new Error(
      "BUMAIL_KEY_FILE must not be readable by group or others: chmod 600 the file.",
    );
  }
  const key = (await io.text(path)).trim();
  if (!KEY_SHAPE.test(key)) {
    throw new Error("BUMAIL_KEY_FILE does not hold a `bumail_…` service key.");
  }
  return key;
}

/** A mailer that sends nothing and says so: for a process with no mail configured. */
function disabledMailer(): Mailer {
  return {
    async send() {
      throw new MailRefused(
        "mail is not configured: set BUMAIL_KEY_FILE (bumail Mail API) or MAIL_URL (SMTP).",
        { transportCode: "MAIL_DISABLED" },
      );
    },
  };
}

/**
 * The mailer for this process, chosen once at start-up:
 *
 * 1. `BUMAIL_KEY_FILE` set: the bumail Mail API (`BUMAIL_URL` and `MAIL_FROM`
 *    too), the key read from that secret file.
 * 2. else `MAIL_URL` set: SMTP through nodemailer (`MAIL_FROM` too).
 * 3. else in development (`NODE_ENV=development`): a console mailer that
 *    prints each mail.
 * 4. else a disabled mailer: every send is refused with `MAIL_DISABLED`, and a
 *    warning at start-up says so (not under `NODE_ENV=test`).
 *
 * A misconfiguration is a start-up error naming the variable, never its value.
 */
export async function mailerOf(
  env: Source = process.env,
  deps: MailDeps = {},
): Promise<ConfiguredMailer> {
  const keyFile = setting(env, "BUMAIL_KEY_FILE");
  if (keyFile !== undefined) {
    const url = setting(env, "BUMAIL_URL");
    if (url === undefined)
      throw new Error("BUMAIL_URL is required with BUMAIL_KEY_FILE.");
    const from = fromOf(env);
    const key = await bumailKeyOf(keyFile, deps.file ?? files);
    return { mailer: createBumailMailer({ url, key, from }), kind: "bumail" };
  }
  const smtpUrl = setting(env, "MAIL_URL");
  if (smtpUrl !== undefined) {
    const from = fromOf(env);
    const transporter = await (deps.transporter ?? nodemailer)(smtpUrl);
    return { mailer: createSmtpMailer({ transporter, from }), kind: "smtp" };
  }
  if (env["NODE_ENV"] === "development") {
    return { mailer: createConsoleMailer(), kind: "console" };
  }
  if (env["NODE_ENV"] !== "test") {
    (deps.warn ?? console.warn)(
      "mail is off: set BUMAIL_KEY_FILE or MAIL_URL, or every send is refused.",
    );
  }
  return { mailer: disabledMailer(), kind: "disabled" };
}

/**
 * Sends in the background: the request that asked for the mail never waits
 * for the transport. A failure is logged as a shape (the error's name, code
 * and transport code), never a recipient, a subject or a link. For retries
 * that survive a restart, queue the send with `@softistx/redis` instead.
 */
export function sendInBackground(
  mailer: Mailer,
  message: MailMessage,
  log: (line: string) => void = console.error,
): void {
  void mailer.send(message).catch((error: unknown) => {
    const failure = error as {
      name?: string;
      code?: string;
      transportCode?: string;
    };
    log(
      `mail not sent: ${failure.name ?? "Error"} ${failure.code ?? ""} ${failure.transportCode ?? ""}`.trim(),
    );
  });
}
