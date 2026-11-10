import PostalMime from "postal-mime";

interface Env {
  SUPABASE_FUNCTION_URL: string;
  INBOUND_EMAIL_WORKER_SECRET: string;
  GMAIL_FORWARD_TO: string;
}

interface ForwardableEmailMessage {
  from: string;
  to: string;
  headers: Headers;
  raw: ReadableStream;
  rawSize: number;
  forward(recipient: string, headers?: Headers): Promise<unknown>;
}

function mailbox(value: string): string {
  const angle = value.match(/<([^<>]+)>/);
  return (angle?.[1] ?? value).trim().toLowerCase();
}

async function stableEmailId(messageId: string | undefined, from: string, to: string, subject: string, date: string, text: string): Promise<string> {
  if (messageId?.trim()) return `message:${messageId.trim().slice(0, 220)}`;
  const source = [from, to, subject, date, text.slice(0, 4000)].join("\n");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source));
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `sha256:${hex}`;
}

export default {
  async email(message: ForwardableEmailMessage, env: Env): Promise<void> {
    const recipient = mailbox(message.to);
    const sender = mailbox(message.from);
    const subjectHeader = message.headers.get("subject") ?? "";
    const messageId = message.headers.get("message-id") ?? undefined;
    const dateHeader = message.headers.get("date") ?? new Date().toISOString();

    try {
      if (/^proposal-[0-9a-f-]{36}@freshcultureenterprises\.com\.ng$/i.test(recipient)) {
        const parsed = await PostalMime.parse(message.raw);
        const textBody = typeof parsed.text === "string" ? parsed.text : "";
        const htmlBody = typeof parsed.html === "string" ? parsed.html : "";
        const emailId = await stableEmailId(messageId, sender, recipient, parsed.subject ?? subjectHeader, dateHeader, textBody);
        const attachments = Array.isArray(parsed.attachments)
          ? parsed.attachments.map((item) => ({
              filename: typeof item.filename === "string" ? item.filename.slice(0, 255) : "attachment",
              content_type: typeof item.mimeType === "string" ? item.mimeType.slice(0, 120) : null,
              size: item.content instanceof Uint8Array ? item.content.byteLength : null,
            }))
          : [];

        const response = await fetch(env.SUPABASE_FUNCTION_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Inbound-Email-Secret": env.INBOUND_EMAIL_WORKER_SECRET,
          },
          body: JSON.stringify({
            email_id: emailId,
            from_email: sender,
            to_email: recipient,
            message_id: messageId ?? null,
            subject: (parsed.subject ?? subjectHeader).slice(0, 998),
            text_body: textBody.slice(0, 100000),
            html_body: htmlBody.slice(0, 200000),
            attachments,
            received_at: typeof parsed.date === "string" && !Number.isNaN(Date.parse(parsed.date))
              ? new Date(parsed.date).toISOString()
              : dateHeader,
          }),
        });
        if (!response.ok) {
          console.error("Proposal reply could not be saved in Fresh Culture.", response.status);
        }
      }
    } catch (error) {
      console.error("Inbound email processing failed; forwarding will still be attempted.", error);
    }

    // Forward every inbound message to the verified Gmail destination. This
    // preserves ordinary info@ mail while proposal aliases are also stored.
    try {
      await message.forward(env.GMAIL_FORWARD_TO);
    } catch (error) {
      console.error("Could not forward inbound email to the Fresh Culture inbox.", error);
      throw error;
    }
  },
};
