import { Category } from "./types";
import { idbDelete, idbGet, idbSet } from "./db";

const CHAT_KEY = "llmChat";

export type PostedRecordSnapshot = {
  id: string;
  amount: number;
  note: string;
  category: Category;
  createAt: string;
};

export type LlmChatPart =
  | { type: "text"; text: string }
  | { type: "image"; voucherId: string; alt?: string }
  | { type: "draftWorkbench"; workbenchKey: string }
  | { type: "postedRecords"; records: PostedRecordSnapshot[] };

export type LlmChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  parts: LlmChatPart[];
};

type LlmChatStore = {
  messages: LlmChatMessage[];
};

function normalizePostedRecord(raw: unknown): PostedRecordSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<PostedRecordSnapshot>;
  const id = String(row.id || "");
  if (!id) return null;
  return {
    id,
    amount: Number(row.amount) || 0,
    note: row.note || "",
    category: row.category === "+" ? "+" : "-",
    createAt: row.createAt || "",
  };
}

function normalizePart(raw: unknown): LlmChatPart | null {
  if (!raw || typeof raw !== "object") return null;
  const part = raw as { type?: string } & Record<string, unknown>;
  if (part.type === "text") {
    return { type: "text", text: String(part.text || "") };
  }
  if (part.type === "image") {
    const voucherId = String(part.voucherId || "");
    if (!voucherId) return null;
    return {
      type: "image",
      voucherId,
      alt: part.alt ? String(part.alt) : undefined,
    };
  }
  if (part.type === "draftWorkbench") {
    const workbenchKey = String(part.workbenchKey || "");
    if (!workbenchKey) return null;
    return { type: "draftWorkbench", workbenchKey };
  }
  if (part.type === "postedRecords") {
    const records = Array.isArray(part.records)
      ? part.records
          .map((row) => normalizePostedRecord(row))
          .filter((row): row is PostedRecordSnapshot => Boolean(row))
      : [];
    return { type: "postedRecords", records };
  }
  return null;
}

function normalizeMessage(raw: unknown): LlmChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Partial<LlmChatMessage>;
  const id = String(row.id || "");
  if (!id) return null;
  const role =
    row.role === "user" || row.role === "assistant" || row.role === "system"
      ? row.role
      : "assistant";
  const parts = Array.isArray(row.parts)
    ? row.parts
        .map((part) => normalizePart(part))
        .filter((part): part is LlmChatPart => Boolean(part))
    : [];
  return { ...row, id, role, parts };
}

export async function getLlmChat(): Promise<LlmChatMessage[]> {
  const raw = await idbGet<LlmChatStore>(CHAT_KEY);
  if (!raw || !Array.isArray(raw.messages)) return [];
  return raw.messages
    .map((row) => normalizeMessage(row))
    .filter((row): row is LlmChatMessage => Boolean(row));
}

export async function saveLlmChat(messages: LlmChatMessage[]): Promise<void> {
  if (!messages.length) {
    await idbDelete(CHAT_KEY);
    return;
  }
  const store: LlmChatStore = {
    messages: messages
      .map((row) => normalizeMessage(row))
      .filter((row): row is LlmChatMessage => Boolean(row)),
  };
  await idbSet(CHAT_KEY, store);
}

export function collectChatVoucherIds(
  messages: Array<{ parts?: Array<{ type?: string; voucherId?: string }> }>,
): string[] {
  const ids: string[] = [];
  messages.forEach((msg) => {
    (msg.parts || []).forEach((part) => {
      if (part.type === "image" && part.voucherId)
        ids.push(String(part.voucherId));
    });
  });
  return Array.from(new Set(ids));
}

export function collectChatWorkbenchKeys(
  messages: Array<{
    parts?: Array<{ type?: string; workbenchKey?: string }>;
  }>,
): string[] {
  const ids: string[] = [];
  messages.forEach((msg) => {
    (msg.parts || []).forEach((part) => {
      if (part.type === "draftWorkbench" && part.workbenchKey) {
        ids.push(String(part.workbenchKey));
      }
    });
  });
  return Array.from(new Set(ids));
}
