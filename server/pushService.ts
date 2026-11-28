const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_BATCH_SIZE = 100;

export type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

type ExpoTicket = {
  status: "ok" | "error";
  details?: { error?: string };
};

export async function sendExpoPushNotifications(messages: ExpoPushMessage[]) {
  let sent = 0;
  const invalidTokens: string[] = [];

  for (let offset = 0; offset < messages.length; offset += MAX_BATCH_SIZE) {
    const batch = messages.slice(offset, offset + MAX_BATCH_SIZE);
    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(batch.map(message => ({ ...message, sound: "default" }))),
    });

    if (!response.ok) {
      throw new Error(`Expo push request failed (${response.status})`);
    }

    const payload = await response.json() as { data?: ExpoTicket[] };
    const tickets = payload.data ?? [];
    tickets.forEach((ticket, index) => {
      if (ticket.status === "ok") {
        sent += 1;
      } else if (ticket.details?.error === "DeviceNotRegistered") {
        invalidTokens.push(batch[index]?.to);
      }
    });
  }

  return { sent, invalidTokens };
}
