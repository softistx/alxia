/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { MailRefused } from "@softistx/mail";
import { type MailDeps, mailerOf, sendInBackground } from "./mailer";

const KEY = "bumail_abcdefgh12345678";
const message = {
  to: "ada@example.test",
  subject: "Hi",
  text: "Hello",
  html: "<p>Hello</p>",
};

function files(mode: number, text = `${KEY}\n`): NonNullable<MailDeps["file"]> {
  return { mode: async () => mode, text: async () => text };
}

const bumail = {
  BUMAIL_KEY_FILE: "/run/secrets/bumail",
  BUMAIL_URL: "https://mail.example.test/graphql",
  MAIL_FROM: "Acme <noreply@example.test>",
};

describe("the mailer, bumail Mail API", () => {
  test("is chosen when BUMAIL_KEY_FILE is set, even with MAIL_URL", async () => {
    const warnings: string[] = [];
    const { kind } = await mailerOf(
      { ...bumail, MAIL_URL: "smtp://mail.example.test" },
      { file: files(0o100600), warn: (line) => warnings.push(line) },
    );
    expect(kind).toBe("bumail");
    expect(warnings).toEqual([]);
  });

  test("refuses a key file group or world readable, without naming the key", async () => {
    const error = await mailerOf(bumail, { file: files(0o100644) }).catch(
      (e: Error) => e,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("chmod 600");
    expect((error as Error).message).not.toContain(KEY);
  });

  test("refuses a file that is not a bumail key, without printing its content", async () => {
    const secret = "hunter2-not-a-key";
    const error = await mailerOf(bumail, {
      file: files(0o100600, secret),
    }).catch((e: Error) => e);
    expect((error as Error).message).toContain("service key");
    expect((error as Error).message).not.toContain(secret);
  });

  test("refuses a missing file, naming the variable", async () => {
    const missing: NonNullable<MailDeps["file"]> = {
      mode: async () => {
        throw new Error("ENOENT");
      },
      text: async () => "",
    };
    await expect(mailerOf(bumail, { file: missing })).rejects.toThrow(
      "BUMAIL_KEY_FILE",
    );
  });

  test("needs BUMAIL_URL and MAIL_FROM", async () => {
    const { BUMAIL_URL: _url, ...noUrl } = bumail;
    await expect(mailerOf(noUrl, { file: files(0o100600) })).rejects.toThrow(
      "BUMAIL_URL",
    );
    const { MAIL_FROM: _from, ...noFrom } = bumail;
    await expect(mailerOf(noFrom, { file: files(0o100600) })).rejects.toThrow(
      "MAIL_FROM",
    );
  });
});

describe("the mailer, SMTP", () => {
  test("is chosen when only MAIL_URL is set, through the transporter", async () => {
    const sent: unknown[] = [];
    const { kind, mailer } = await mailerOf(
      {
        MAIL_URL: "smtp://u:p@mail.example.test:587",
        MAIL_FROM: "noreply@example.test",
      },
      {
        transporter: async (url) => {
          expect(url).toBe("smtp://u:p@mail.example.test:587");
          return {
            sendMail: async (mail) => {
              sent.push(mail);
              return {
                messageId: "<1@example.test>",
                accepted: [],
                rejected: [],
                pending: [],
                response: "250",
              } as never;
            },
          };
        },
      },
    );
    expect(kind).toBe("smtp");
    await mailer.send(message);
    expect(sent).toHaveLength(1);
  });

  test("needs MAIL_FROM", async () => {
    await expect(
      mailerOf(
        { MAIL_URL: "smtp://mail.example.test" },
        { transporter: async () => ({ sendMail: async () => ({}) as never }) },
      ),
    ).rejects.toThrow("MAIL_FROM");
  });
});

describe("without a configured transport", () => {
  test("development prints to the console", async () => {
    const { kind } = await mailerOf({ NODE_ENV: "development" });
    expect(kind).toBe("console");
  });

  test("production is disabled: it warns once and refuses every send", async () => {
    const warnings: string[] = [];
    const { kind, mailer } = await mailerOf(
      { NODE_ENV: "production" },
      { warn: (line) => warnings.push(line) },
    );
    expect(kind).toBe("disabled");
    expect(warnings).toHaveLength(1);
    const error = await mailer.send(message).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MailRefused);
    expect((error as MailRefused).transportCode).toBe("MAIL_DISABLED");
  });

  test("an unset NODE_ENV is disabled too, and a test run stays quiet", async () => {
    const warnings: string[] = [];
    expect(
      (await mailerOf({}, { warn: (line) => warnings.push(line) })).kind,
    ).toBe("disabled");
    expect(warnings).toHaveLength(1);
    await mailerOf(
      { NODE_ENV: "test" },
      { warn: (line) => warnings.push(line) },
    );
    expect(warnings).toHaveLength(1);
  });
});

describe("sending in the background", () => {
  test("returns at once and logs a failure as a shape, never the recipient", async () => {
    const lines: string[] = [];
    const { mailer } = await mailerOf(
      { NODE_ENV: "production" },
      { warn: () => {} },
    );
    sendInBackground(mailer, message, (line) => lines.push(line));
    await Bun.sleep(5);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("MAIL_DISABLED");
    expect(lines[0]).not.toContain("ada@example.test");
  });
});
