import SMTPConnection, { type SendInfo } from "smtp-connection";

export const SMTP_HOST = process.env.MPW_SMTP_HOST ?? "127.0.0.1";
export const SMTP_PORT = Number(process.env.MPW_SMTP_PORT ?? "1125");

export function sendRaw(raw: Buffer, from: string, to: string[]): Promise<SendInfo> {
  return new Promise((resolve, reject) => {
    const connection = new SMTPConnection({
      host: SMTP_HOST,
      port: SMTP_PORT,
      ignoreTLS: true,
      opportunisticTLS: false,
    });

    let settled = false;
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      try {
        connection.close();
      } catch {
        // The socket may already be closed after a chaos 451.
      }
      reject(error);
    };

    connection.once("error", fail);
    connection.connect((connectError) => {
      if (connectError) return fail(connectError);
      connection.send({ from, to }, raw, (sendError, info) => {
        if (sendError) return fail(sendError);
        if (!info) return fail(new Error("SMTP send returned no info"));
        settled = true;
        connection.quit();
        resolve(info);
      });
    });
  });
}
