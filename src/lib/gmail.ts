export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  unread: boolean;
}

export interface GmailMessageDetail extends GmailMessageSummary {
  body: string;
}

function getHeader(
  headers: Array<{ name?: string; value?: string }> | undefined,
  name: string
): string {
  const found = headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase());
  return found?.value ?? '';
}

function decodeBase64Url(data: string | undefined): string {
  if (!data) return '';
  try {
    const padded = data.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function extractBodyText(payload: any): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      const nested = extractBodyText(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) return decodeBase64Url(payload.body.data);
  return '';
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function listGmailMessages(
  accessToken: string,
  maxResults = 12
): Promise<GmailMessageSummary[]> {
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (listRes.status === 401) throw new Error('AUTH_EXPIRED');
  if (!listRes.ok) {
    throw new Error(`Gmail API error (${listRes.status})`);
  }
  const listJson = (await listRes.json()) as { messages?: Array<{ id: string; threadId: string }> };
  const items = listJson.messages ?? [];
  if (items.length === 0) return [];

  const details = await Promise.all(
    items.map(async (item) => {
      const res = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${item.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (res.status === 401) throw new Error('AUTH_EXPIRED');
      if (!res.ok) return null;
      const msg = (await res.json()) as any;
      return {
        id: msg.id,
        threadId: msg.threadId,
        subject: getHeader(msg.payload?.headers, 'Subject') || '(No subject)',
        from: getHeader(msg.payload?.headers, 'From') || 'Unknown sender',
        date: getHeader(msg.payload?.headers, 'Date'),
        snippet: msg.snippet ?? '',
        unread: Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD'),
      } as GmailMessageSummary;
    })
  );

  return details.filter((d): d is GmailMessageSummary => d !== null);
}

export async function getGmailMessage(
  accessToken: string,
  messageId: string
): Promise<GmailMessageDetail> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}?format=full`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new Error('AUTH_EXPIRED');
  if (!res.ok) throw new Error(`Failed to open message (${res.status})`);
  const msg = (await res.json()) as any;
  const plainBody = extractBodyText(msg.payload);
  return {
    id: msg.id,
    threadId: msg.threadId,
    subject: getHeader(msg.payload?.headers, 'Subject') || '(No subject)',
    from: getHeader(msg.payload?.headers, 'From') || 'Unknown sender',
    date: getHeader(msg.payload?.headers, 'Date'),
    snippet: msg.snippet ?? '',
    unread: Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD'),
    body: plainBody || msg.snippet || '(Empty message)',
  };
}

export async function sendGmailMessage(
  accessToken: string,
  to: string,
  subject: string,
  body: string
): Promise<void> {
  const safeTo = to.replace(/[\r\n]/g, '').trim();
  const safeSubject = subject.replace(/[\r\n]/g, '').trim();
  const rfc822 = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    body,
  ].join('\r\n');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodeBase64Url(rfc822) }),
  });
  if (res.status === 401) throw new Error('AUTH_EXPIRED');
  if (!res.ok) throw new Error(`Failed to send email (${res.status})`);
}

export async function trashGmailMessage(
  accessToken: string,
  messageId: string
): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new Error('AUTH_EXPIRED');
  if (!res.ok) throw new Error(`Failed to move email to Trash (${res.status})`);
}
