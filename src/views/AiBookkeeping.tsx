import React, {
  FC,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import dayjs from "dayjs";
import Layout from "component/common/Layout";
import DelayedReady from "component/common/DelayedReady";
import { Skeleton } from "component/common/Skeleton";
import AgentChatShell, { AgentChatMessage } from "component/ai/AgentChatShell";
import {
  BookkeepingDraftWorkbenchProps,
  DraftHistoryState,
} from "component/ai/BookkeepingDraftWorkbench";
import Context from "contexts/context";
import { compressImage, createVoucherId } from "lib/compressImage";
import {
  LlmDraft,
  LlmDraftItem,
  collectAllDraftVoucherIds,
  collectDraftHistoryItems,
  collectDraftItems,
  collectDraftVoucherIds,
  createDraftBatchId,
  createDraftClientKey,
  getLlmDrafts,
  joinDraftNotes,
  normalizeDraftItem,
  removeLlmDraftBatch,
  saveLlmDrafts,
  upsertLlmDraft,
} from "lib/llmDraft";
import { putVoucher, unlinkVouchersIfUnreferenced } from "lib/db";
import { ensureVoucherBlob, uploadVoucherIfLoggedIn } from "lib/vouchers";
import {
  LlmChatMessage,
  LlmChatPart,
  PostedRecordSnapshot,
  collectChatWorkbenchKeys,
  getLlmChat,
  saveLlmChat,
} from "lib/llmChat";
import { moneyFormat, moneyRound, moneySum } from "lib/money";
import { newUlid } from "lib/ulid";
import { batchCreateRecords, extractBookkeeping, isLoggedIn } from "lib/sync";
import type { LlmExtractItem, LlmExtractScene } from "lib/sync";
import { ExploreTag, IncomeTag, MainTag } from "lib/types";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error("读图失败"));
    reader.readAsDataURL(blob);
  });
}

function mapSuggestedBase(
  suggested: string | undefined,
  mainTags: MainTag[],
): string {
  const name = (suggested || "").trim();
  if (!name) return "";
  const hit = mainTags.find((t) => t.name === name || t.id === name);
  return hit?.id || "";
}

function toPostedSnapshots(items: LlmDraftItem[]): PostedRecordSnapshot[] {
  return items
    .filter((item) => item.localRecordId)
    .map((item) => ({
      id: String(item.localRecordId),
      amount: moneyRound(item.amount),
      note: item.note || "",
      category: item.category === "+" ? "+" : "-",
      createAt: item.createAt || "",
    }));
}

function serializeChatMessages(messages: AgentChatMessage[]): LlmChatMessage[] {
  return messages.map((msg) => ({
    id: msg.id,
    role: msg.role,
    parts: msg.parts.flatMap((part): LlmChatPart[] => {
      if (part.type === "image") {
        if (!part.voucherId) return [];
        return [
          {
            type: "image",
            voucherId: String(part.voucherId),
            alt: part.alt,
          },
        ];
      }
      if (part.type === "postedRecords") {
        return [
          {
            type: "postedRecords",
            records: part.records.map((row) => ({
              ...row,
              id: String(row.id),
            })),
          },
        ];
      }
      return [part];
    }),
  }));
}

async function hydrateChatMessages(
  stored: LlmChatMessage[],
  urls: string[],
): Promise<AgentChatMessage[]> {
  const next: AgentChatMessage[] = [];
  for (const msg of stored) {
    const parts: AgentChatMessage["parts"] = [];
    for (const part of msg.parts) {
      if (part.type === "image") {
        const blob = await ensureVoucherBlob(part.voucherId);
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        urls.push(url);
        parts.push({
          type: "image",
          url,
          voucherId: part.voucherId,
          alt: part.alt,
        });
        continue;
      }
      parts.push(part);
    }
    next.push({ ...msg, id: msg.id, role: msg.role, parts });
  }
  return next;
}

function replaceWorkbenchPart(
  messages: AgentChatMessage[],
  batchId: string,
  posted: PostedRecordSnapshot[],
  text: string,
  keepWorkbench: boolean,
): AgentChatMessage[] {
  return messages.map((msg) => {
    const hit = msg.parts.some(
      (part) => part.type === "draftWorkbench" && part.workbenchKey === batchId,
    );
    if (!hit) return msg;
    const parts: AgentChatMessage["parts"] = [];
    msg.parts.forEach((part) => {
      if (part.type === "text") {
        parts.push({ type: "text", text });
        return;
      }
      if (part.type === "draftWorkbench" && part.workbenchKey === batchId) {
        if (posted.length) {
          parts.push({ type: "postedRecords", records: posted });
        }
        if (keepWorkbench) {
          parts.push(part);
        }
        return;
      }
      parts.push(part);
    });
    return { ...msg, parts };
  });
}

function mergeReceiptDrafts(items: LlmDraftItem[]): LlmDraftItem[] {
  if (items.length <= 1) return items;
  const amount = moneyRound(moneySum(items.map((item) => item.amount)));
  const originalNote = joinDraftNotes(
    items.map((item) => item.originalNote || item.note),
  );
  const shortNote = joinDraftNotes(items.map((item) => item.shortNote));
  const noteSimplified = Boolean(shortNote);
  const times = items
    .map((item) => item.createAt)
    .filter(Boolean)
    .sort();
  return [
    normalizeDraftItem({
      ...items[0],
      clientKey: createDraftClientKey(),
      amount,
      note: noteSimplified ? shortNote : originalNote,
      originalNote,
      shortNote,
      noteSimplified,
      createAt: times[0] || items[0].createAt || "",
      voucherIds: [],
      localRecordId: undefined,
      lastError: undefined,
    }),
  ];
}

function extractItemsToDraft(
  items: LlmExtractItem[],
  mainTags: MainTag[],
  scene?: LlmExtractScene,
): LlmDraftItem[] {
  const drafts = items.map((item) => {
    const suggested = item.suggestedMainTag || "";
    const base = item.base || mapSuggestedBase(suggested, mainTags);
    const note = item.note || "";
    const shortNote = (item.shortNote || "").trim();
    const noteSimplified = Boolean(shortNote);
    return normalizeDraftItem({
      clientKey: createDraftClientKey(),
      amount: moneyRound(Number(item.amount) || 0),
      createAt: item.createAt || "",
      note: noteSimplified ? shortNote : note,
      originalNote: note,
      shortNote,
      noteSimplified,
      category: item.category === "+" ? "+" : "-",
      base,
      exploreId: item.exploreId || "",
      overlayExploreId: item.overlayExploreId || "",
      incomeTagId: item.incomeTagId || "",
      voucherIds: [],
      suggestedMainTag: suggested,
    });
  });
  return scene === "receipt" ? mergeReceiptDrafts(drafts) : drafts;
}

function buildTagCatalog(
  mainTags: MainTag[],
  exploreTags: ExploreTag[],
  incomeTags: IncomeTag[],
) {
  return {
    mainTags: mainTags.map((tag) => ({
      ...tag,
      id: String(tag.id),
      name: tag.name,
    })),
    exploreTags: exploreTags.map((tag) => ({
      ...tag,
      id: String(tag.id),
      text: tag.text,
      parent: tag.parent,
    })),
    incomeTags: incomeTags.map((tag) => ({
      ...tag,
      id: String(tag.id),
      text: tag.text,
    })),
  };
}

const AiBookkeeping: FC = () => {
  const {
    createRecord,
    currentLedgerId,
    mainTags,
    exploreTags,
    incomeTags,
    ready,
  } = useContext(Context);
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<LlmDraft[]>([]);
  const [pendingAutoAttach, setPendingAutoAttach] = useState<
    Record<string, string>
  >({});
  const [errorsByClientKey, setErrorsByClientKey] = useState<
    Record<string, string>
  >({});
  const restoredRef = useRef(false);
  const chatReadyRef = useRef(false);
  const objectUrlsRef = useRef<string[]>([]);
  const draftsRef = useRef<LlmDraft[]>([]);
  const messagesRef = useRef<AgentChatMessage[]>([]);

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (!chatReadyRef.current) return;
    void saveLlmChat(serializeChatMessages(messages));
  }, [messages]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const persistDrafts = useCallback(async (next: LlmDraft[]) => {
    const saved = await saveLlmDrafts(next);
    draftsRef.current = saved;
    setDrafts(saved);
    return saved;
  }, []);

  useEffect(() => {
    if (!ready || restoredRef.current) return;
    restoredRef.current = true;
    void (async () => {
      const [storedChat, existing] = await Promise.all([
        getLlmChat(),
        getLlmDrafts(),
      ]);
      draftsRef.current = existing;
      setDrafts(existing);
      const hydrated = await hydrateChatMessages(
        storedChat,
        objectUrlsRef.current,
      );
      const chatKeys = new Set(collectChatWorkbenchKeys(hydrated));
      const missing = existing.filter((batch) => !chatKeys.has(batch.id));
      let nextMessages = hydrated;
      if (!hydrated.length && existing.length) {
        const total = existing.reduce(
          (sum, batch) => sum + batch.items.length,
          0,
        );
        nextMessages = [
          {
            id: newUlid(),
            role: "system",
            parts: [
              {
                type: "text",
                text: `有未提交的识别结果，已从本地恢复 ${existing.length} 批、共 ${total} 条`,
              },
            ],
          },
          ...existing.map((batch) => ({
            id: newUlid(),
            role: "assistant" as const,
            parts: [
              {
                type: "text" as const,
                text: `已恢复 ${batch.items.length} 条草稿，可继续编辑后提交`,
              },
              { type: "draftWorkbench" as const, workbenchKey: batch.id },
            ],
          })),
        ];
      } else if (missing.length) {
        nextMessages = [
          ...hydrated,
          ...missing.map((batch) => ({
            id: newUlid(),
            role: "assistant" as const,
            parts: [
              {
                type: "text" as const,
                text: `已恢复 ${batch.items.length} 条草稿，可继续编辑后提交`,
              },
              { type: "draftWorkbench" as const, workbenchKey: batch.id },
            ],
          })),
        ];
      }
      messagesRef.current = nextMessages;
      setMessages(nextMessages);
      chatReadyRef.current = true;
    })();
  }, [ready]);

  const appendMessages = useCallback((rows: AgentChatMessage[]) => {
    setMessages((prev) => [...prev, ...rows]);
  }, []);

  const runExtract = useCallback(
    async (input: {
      mode: "image" | "text";
      text?: string;
      imageBase64?: string;
      imageMime?: string;
      previewUrl?: string;
      voucherBlob?: Blob;
      voucherId?: string;
    }) => {
      const userParts: AgentChatMessage["parts"] = [];
      if (input.mode === "text" && input.text) {
        userParts.push({ type: "text", text: input.text });
      }
      if (input.previewUrl) {
        userParts.push({
          type: "image",
          url: input.previewUrl,
          voucherId: input.voucherId,
        });
      }
      if (userParts.length) {
        appendMessages([{ id: newUlid(), role: "user", parts: userParts }]);
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text: "当前离线：AI 识别需要网络。明细页右下角加号仍可离线手记一笔。",
              },
            ],
          },
        ]);
        return;
      }
      if (!isLoggedIn()) {
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text: "请先在「我的」登录后再使用截图/口语记账（识别走服务端）。",
              },
            ],
          },
        ]);
        return;
      }
      setSending(true);
      try {
        const res = await extractBookkeeping({
          mode: input.mode,
          text: input.text,
          imageBase64: input.imageBase64,
          imageMime: input.imageMime,
          now: dayjs().format("YYYY-MM-DDTHH:mm:ss"),
          tags: buildTagCatalog(mainTags, exploreTags, incomeTags),
        });
        const items = extractItemsToDraft(res.items || [], mainTags, res.scene);
        if (!items.length) {
          appendMessages([
            {
              id: newUlid(),
              role: "assistant",
              parts: [
                {
                  type: "text",
                  text:
                    res.rawSummary ||
                    "没有识别到可记账条目，请换一张图或再说一次。",
                },
              ],
            },
          ]);
          return;
        }
        const batch: LlmDraft = {
          id: createDraftBatchId(),
          updatedAt: new Date().toISOString(),
          source: input.mode,
          items,
          past: [],
          future: [],
        };
        const saved = await upsertLlmDraft(batch);
        draftsRef.current = saved;
        setDrafts(saved);
        if (input.mode === "image" && input.voucherId) {
          setPendingAutoAttach((prev) => ({
            ...prev,
            [batch.id]: input.voucherId as string,
          }));
        }
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text:
                  res.rawSummary || `识别到 ${items.length} 条，请核对后提交`,
              },
              { type: "draftWorkbench", workbenchKey: batch.id },
            ],
          },
        ]);
      } catch (error) {
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text:
                  error instanceof Error
                    ? `识别失败：${error.message}`
                    : "识别失败，请稍后重试",
              },
            ],
          },
        ]);
        throw error;
      } finally {
        setSending(false);
      }
    },
    [appendMessages, exploreTags, incomeTags, mainTags],
  );

  const onSendText = useCallback(
    async (text: string) => {
      await runExtract({ mode: "text", text });
    },
    [runExtract],
  );

  const onSendImage = useCallback(
    async (file: File) => {
      const compressed = await compressImage(file);
      const imageBase64 = await blobToBase64(compressed);
      const voucherId = createVoucherId();
      await putVoucher(voucherId, compressed);
      await uploadVoucherIfLoggedIn(voucherId, compressed);
      const previewUrl = URL.createObjectURL(compressed);
      objectUrlsRef.current.push(previewUrl);
      await runExtract({
        mode: "image",
        imageBase64,
        imageMime: "image/jpeg",
        previewUrl,
        voucherBlob: compressed,
        voucherId,
      });
    },
    [runExtract],
  );

  const onDraftChange = useCallback(
    (batchId: string, items: LlmDraftItem[], history: DraftHistoryState) => {
      const prev = draftsRef.current;
      const current = prev.find((batch) => batch.id === batchId);
      if (!current) return;
      const next = items.length
        ? prev.map((batch) =>
            batch.id === batchId
              ? {
                  ...batch,
                  items,
                  past: history.past,
                  future: history.future,
                  updatedAt: new Date().toISOString(),
                }
              : batch,
          )
        : prev.filter((batch) => batch.id !== batchId);
      draftsRef.current = next;
      setDrafts(next);
      void (async () => {
        await persistDrafts(next);
        if (!items.length) {
          const voucherIds = collectDraftVoucherIds(
            collectDraftHistoryItems(current),
          );
          if (voucherIds.length) {
            await unlinkVouchersIfUnreferenced(voucherIds, {
              draftItems: collectDraftItems(next),
            });
          }
        }
      })();
    },
    [persistDrafts],
  );

  const onDiscardDraft = useCallback(
    async (batchId: string) => {
      const target = draftsRef.current.find((batch) => batch.id === batchId);
      const voucherIds = collectAllDraftVoucherIds(target ? [target] : []);
      const next = await removeLlmDraftBatch(batchId);
      draftsRef.current = next;
      setDrafts(next);
      if (voucherIds.length) {
        await unlinkVouchersIfUnreferenced(voucherIds, {
          draftItems: collectDraftItems(next),
        });
      }
      appendMessages([
        {
          id: newUlid(),
          role: "assistant",
          parts: [{ type: "text", text: "已作废该批识别草稿。" }],
        },
      ]);
    },
    [appendMessages],
  );

  const patchSubmittedMessage = useCallback(
    (
      batchId: string,
      posted: PostedRecordSnapshot[],
      text: string,
      keepWorkbench: boolean,
    ) => {
      setMessages((prev) => {
        const next = replaceWorkbenchPart(
          prev,
          batchId,
          posted,
          text,
          keepWorkbench,
        );
        messagesRef.current = next;
        return next;
      });
    },
    [],
  );

  const onSubmitDraft = useCallback(
    async (batchId: string, items: LlmDraftItem[]) => {
      if (!items.length || submittingId) return;
      const batch = draftsRef.current.find((row) => row.id === batchId);
      if (!batch) return;
      setSubmittingId(batchId);
      setErrorsByClientKey((prev) => {
        const nextErrors = { ...prev };
        items.forEach((item) => {
          delete nextErrors[item.clientKey];
        });
        return nextErrors;
      });
      try {
        const withLocal: LlmDraftItem[] = [];
        for (const item of items) {
          let localRecordId = item.localRecordId;
          if (!localRecordId) {
            localRecordId = createRecord({
              category: item.category,
              base: item.base || "",
              exploreId: item.exploreId || "",
              overlayExploreId: item.overlayExploreId || "",
              incomeTagId: item.incomeTagId || "",
              amount: moneyRound(item.amount),
              note: item.note || "",
              createAt: item.createAt || dayjs().format("YYYY-MM-DDTHH:mm:ss"),
              ledgerId: currentLedgerId,
              voucherIds: item.voucherIds || [],
            });
          }
          withLocal.push(
            normalizeDraftItem({
              ...item,
              localRecordId,
              lastError: undefined,
            }),
          );
        }

        const dropBatch = async () => {
          const next = draftsRef.current.filter((row) => row.id !== batchId);
          await persistDrafts(next);
        };

        if (!isLoggedIn()) {
          await dropBatch();
          const leftoverVouchers = collectDraftVoucherIds(
            collectDraftHistoryItems(batch),
          );
          if (leftoverVouchers.length) {
            await unlinkVouchersIfUnreferenced(leftoverVouchers, {
              draftItems: collectDraftItems(draftsRef.current),
            });
          }
          patchSubmittedMessage(
            batchId,
            toPostedSnapshots(withLocal),
            `已写入本地 ${withLocal.length} 条账目。未登录，跳过云端同步。`,
            false,
          );
          return;
        }

        await persistDrafts(
          draftsRef.current.map((row) =>
            row.id === batchId
              ? {
                  ...row,
                  items: withLocal,
                  updatedAt: new Date().toISOString(),
                }
              : row,
          ),
        );

        const payload = withLocal.map((item) => ({
          clientKey: item.clientKey,
          id: String(item.localRecordId),
          category: item.category,
          base: item.base || "",
          exploreId: item.exploreId || "",
          overlayExploreId: item.overlayExploreId || "",
          incomeTagId: item.incomeTagId || "",
          amount: moneyFormat(item.amount),
          note: item.note || "",
          createAt: item.createAt || dayjs().format("YYYY-MM-DDTHH:mm:ss"),
          ledgerId: currentLedgerId,
          voucherIds: item.voucherIds || [],
        }));

        const res = await batchCreateRecords(payload);
        const resultMap = new Map(
          (res.results || []).map((row) => [row.clientKey, row]),
        );
        const failed: LlmDraftItem[] = [];
        const okKeys: string[] = [];
        const nextErrors: Record<string, string> = {};

        withLocal.forEach((item) => {
          const row = resultMap.get(item.clientKey);
          if (row?.ok) {
            okKeys.push(item.clientKey);
            return;
          }
          const error = row?.error || "同步失败";
          nextErrors[item.clientKey] = error;
          failed.push(normalizeDraftItem({ ...item, lastError: error }));
        });

        if (!failed.length) {
          await dropBatch();
          const leftoverVouchers = collectDraftVoucherIds(
            collectDraftHistoryItems(batch),
          );
          if (leftoverVouchers.length) {
            await unlinkVouchersIfUnreferenced(leftoverVouchers, {
              draftItems: collectDraftItems(draftsRef.current),
            });
          }
          patchSubmittedMessage(
            batchId,
            toPostedSnapshots(withLocal),
            `已提交 ${withLocal.length} 条，本地与云端均成功。`,
            false,
          );
          return;
        }

        await persistDrafts(
          draftsRef.current.map((row) =>
            row.id === batchId
              ? {
                  ...row,
                  items: failed,
                  past: [],
                  future: [],
                  updatedAt: new Date().toISOString(),
                }
              : row,
          ),
        );
        const droppedVouchers = collectDraftVoucherIds(
          collectDraftHistoryItems(batch),
        );
        if (droppedVouchers.length) {
          await unlinkVouchersIfUnreferenced(droppedVouchers, {
            draftItems: collectDraftItems(draftsRef.current),
          });
        }
        setErrorsByClientKey((prev) => ({ ...prev, ...nextErrors }));
        const succeeded = withLocal.filter((item) =>
          okKeys.includes(item.clientKey),
        );
        patchSubmittedMessage(
          batchId,
          toPostedSnapshots(succeeded),
          `成功 ${okKeys.length} 条，失败 ${failed.length} 条。失败条目仍留在卡片中，可改后重试。`,
          true,
        );
      } catch (error) {
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text:
                  error instanceof Error
                    ? `提交失败：${error.message}`
                    : "提交失败",
              },
            ],
          },
        ]);
        throw error;
      } finally {
        setSubmittingId(null);
      }
    },
    [
      appendMessages,
      createRecord,
      currentLedgerId,
      patchSubmittedMessage,
      persistDrafts,
      submittingId,
    ],
  );

  const workbenches = useMemo(() => {
    const map: Record<string, BookkeepingDraftWorkbenchProps> = {};
    drafts.forEach((batch) => {
      map[batch.id] = {
        items: batch.items,
        past: batch.past || [],
        future: batch.future || [],
        onChange: (items, history) => onDraftChange(batch.id, items, history),
        onSubmit: (items) => onSubmitDraft(batch.id, items),
        onDiscard: () => onDiscardDraft(batch.id),
        submitting: submittingId === batch.id,
        errorsByClientKey,
        compact: true,
        autoAttachVoucherId: pendingAutoAttach[batch.id],
        onAutoAttachConsumed: () => {
          setPendingAutoAttach((prev) => {
            if (!prev[batch.id]) return prev;
            const next = { ...prev };
            delete next[batch.id];
            return next;
          });
        },
      };
    });
    return map;
  }, [
    drafts,
    errorsByClientKey,
    onDiscardDraft,
    onDraftChange,
    onSubmitDraft,
    pendingAutoAttach,
    submittingId,
  ]);

  return (
    <Layout>
      <DelayedReady
        resetKey={currentLedgerId}
        skeleton={
          <div
            className="space-y-3 px-4 py-6"
            aria-busy="true"
            aria-label="加载中"
          >
            <Skeleton className="mx-auto h-12 w-12 rounded-2xl" />
            <Skeleton className="mx-auto h-4 w-48" />
            <Skeleton className="mx-auto h-3 w-64" />
          </div>
        }
      >
        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <AgentChatShell
            className="min-h-0 flex-1"
            messages={messages}
            sending={sending}
            onSendText={onSendText}
            onSendImage={onSendImage}
            workbenches={workbenches}
          />
        </div>
      </DelayedReady>
    </Layout>
  );
};

export default AiBookkeeping;
