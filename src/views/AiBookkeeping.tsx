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
import AgentChatShell, {
  AgentChatMessage,
} from "component/ai/AgentChatShell";
import { BookkeepingDraftWorkbenchProps } from "component/ai/BookkeepingDraftWorkbench";
import Context from "contexts/context";
import { compressImage } from "lib/compressImage";
import {
  LlmDraft,
  LlmDraftItem,
  clearLlmDraft,
  collectDraftVoucherIds,
  createDraftClientKey,
  getLlmDraft,
  normalizeDraftItem,
  removeLlmDraftItems,
  saveLlmDraft,
} from "lib/llmDraft";
import { unlinkVouchersIfUnreferenced } from "lib/db";
import { moneyFormat, moneyRound } from "lib/money";
import { newUlid } from "lib/ulid";
import {
  batchCreateRecords,
  extractBookkeeping,
  isLoggedIn,
} from "lib/sync";
import type { LlmExtractItem } from "lib/sync";
import { MainTag } from "lib/types";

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

function extractItemsToDraft(
  items: LlmExtractItem[],
  mainTags: MainTag[],
): LlmDraftItem[] {
  return items.map((item) => {
    const suggested = item.suggestedMainTag || "";
    const base = item.base || mapSuggestedBase(suggested, mainTags);
    return normalizeDraftItem({
      clientKey: createDraftClientKey(),
      amount: moneyRound(Number(item.amount) || 0),
      createAt: item.createAt || "",
      note: item.note || "",
      category: item.category === "+" ? "+" : "-",
      base,
      exploreId: item.exploreId || "",
      overlayExploreId: item.overlayExploreId || "",
      incomeTagId: item.incomeTagId || "",
      voucherIds: [],
      suggestedMainTag: suggested,
    });
  });
}

const AiBookkeeping: FC = () => {
  const { createRecord, currentLedgerId, mainTags, ready } =
    useContext(Context);
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draft, setDraft] = useState<LlmDraft | null>(null);
  const [errorsByClientKey, setErrorsByClientKey] = useState<
    Record<string, string>
  >({});
  const [activeWorkbenchKey, setActiveWorkbenchKey] = useState<string | null>(
    null,
  );
  const restoredRef = useRef(false);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const persistDraft = useCallback(async (next: LlmDraft | null) => {
    if (!next || !next.items.length) {
      await clearLlmDraft();
      setDraft(null);
      return;
    }
    const saved = await saveLlmDraft(next);
    setDraft(saved);
  }, []);

  useEffect(() => {
    if (!ready || restoredRef.current) return;
    restoredRef.current = true;
    void (async () => {
      const existing = await getLlmDraft();
      if (!existing?.items.length) return;
      setDraft(existing);
      const key = `wb-${existing.updatedAt || "restored"}`;
      setActiveWorkbenchKey(key);
      setMessages([
        {
          id: newUlid(),
          role: "system",
          parts: [{ type: "text", text: "有未提交的识别结果，已从本地恢复" }],
        },
        {
          id: newUlid(),
          role: "assistant",
          parts: [
            {
              type: "text",
              text: `已恢复 ${existing.items.length} 条草稿，可继续编辑后提交`,
            },
            { type: "draftWorkbench", workbenchKey: key },
          ],
        },
      ]);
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
    }) => {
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
      setErrorsByClientKey({});
      try {
        const userParts: AgentChatMessage["parts"] = [];
        if (input.mode === "text" && input.text) {
          userParts.push({ type: "text", text: input.text });
        }
        if (input.previewUrl) {
          userParts.push({ type: "image", url: input.previewUrl });
        }
        appendMessages([
          { id: newUlid(), role: "user", parts: userParts },
        ]);

        const res = await extractBookkeeping({
          mode: input.mode,
          text: input.text,
          imageBase64: input.imageBase64,
          imageMime: input.imageMime,
          now: dayjs().format("YYYY-MM-DDTHH:mm:ss"),
        });
        const items = extractItemsToDraft(res.items || [], mainTags);
        if (!items.length) {
          appendMessages([
            {
              id: newUlid(),
              role: "assistant",
              parts: [
                {
                  type: "text",
                  text: res.rawSummary || "没有识别到可记账条目，请换一张图或再说一次。",
                },
              ],
            },
          ]);
          return;
        }
        const nextDraft: LlmDraft = {
          updatedAt: new Date().toISOString(),
          source: input.mode,
          items,
        };
        await persistDraft(nextDraft);
        const key = `wb-${Date.now()}`;
        setActiveWorkbenchKey(key);
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text:
                  res.rawSummary ||
                  `识别到 ${items.length} 条，请核对后提交`,
              },
              { type: "draftWorkbench", workbenchKey: key },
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
    [appendMessages, mainTags, persistDraft],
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
      const previewUrl = URL.createObjectURL(compressed);
      objectUrlsRef.current.push(previewUrl);
      await runExtract({
        mode: "image",
        imageBase64,
        imageMime: "image/jpeg",
        previewUrl,
      });
    },
    [runExtract],
  );

  const onDraftChange = useCallback(
    (items: LlmDraftItem[]) => {
      const prevIds = collectDraftVoucherIds(draft?.items);
      const nextIds = new Set(collectDraftVoucherIds(items));
      const removed = prevIds.filter((id) => !nextIds.has(id));
      const next: LlmDraft = {
        updatedAt: draft?.updatedAt || new Date().toISOString(),
        source: draft?.source || "mixed",
        items,
      };
      setDraft(next);
      void (async () => {
        await persistDraft(items.length ? next : null);
        if (removed.length) {
          await unlinkVouchersIfUnreferenced(removed, { draftItems: items });
        }
      })();
    },
    [draft, persistDraft],
  );

  const onSubmitDraft = useCallback(
    async (items: LlmDraftItem[]) => {
      if (!items.length || submitting) return;
      setSubmitting(true);
      setErrorsByClientKey({});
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
              createAt:
                item.createAt ||
                dayjs().format("YYYY-MM-DDTHH:mm:ss"),
              ledgerId: currentLedgerId,
              voucherIds: item.voucherIds || [],
            });
          }
          withLocal.push(
            normalizeDraftItem({ ...item, localRecordId, lastError: undefined }),
          );
        }

        if (!isLoggedIn()) {
          await persistDraft(null);
          setActiveWorkbenchKey(null);
          appendMessages([
            {
              id: newUlid(),
              role: "assistant",
              parts: [
                {
                  type: "text",
                  text: `已写入本地 ${withLocal.length} 条账目。未登录，跳过云端同步。`,
                },
              ],
            },
          ]);
          return;
        }

        // 先落草稿（含 localRecordId），整批推服失败时可重试且不重复建本地账
        await persistDraft({
          updatedAt: new Date().toISOString(),
          source: draft?.source || "mixed",
          items: withLocal,
        });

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
          createAt:
            item.createAt || dayjs().format("YYYY-MM-DDTHH:mm:ss"),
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
          failed.push(
            normalizeDraftItem({ ...item, lastError: error }),
          );
        });

        if (okKeys.length) {
          await removeLlmDraftItems(okKeys);
        }

        if (!failed.length) {
          await persistDraft(null);
          setActiveWorkbenchKey(null);
          setErrorsByClientKey({});
          appendMessages([
            {
              id: newUlid(),
              role: "assistant",
              parts: [
                {
                  type: "text",
                  text: `已提交 ${withLocal.length} 条，本地与云端均成功。`,
                },
              ],
            },
          ]);
          return;
        }

        const remain: LlmDraft = {
          updatedAt: new Date().toISOString(),
          source: draft?.source || "mixed",
          items: failed,
        };
        await persistDraft(remain);
        setErrorsByClientKey(nextErrors);
        appendMessages([
          {
            id: newUlid(),
            role: "assistant",
            parts: [
              {
                type: "text",
                text: `成功 ${okKeys.length} 条，失败 ${failed.length} 条。失败条目仍留在卡片中，可改后重试。`,
              },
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
                    ? `提交失败：${error.message}`
                    : "提交失败",
              },
            ],
          },
        ]);
        throw error;
      } finally {
        setSubmitting(false);
      }
    },
    [appendMessages, createRecord, currentLedgerId, draft, persistDraft, submitting],
  );

  const workbenches = useMemo(() => {
    if (!activeWorkbenchKey || !draft?.items.length) return {};
    const props: BookkeepingDraftWorkbenchProps = {
      items: draft.items,
      onChange: onDraftChange,
      onSubmit: onSubmitDraft,
      submitting,
      errorsByClientKey,
      compact: true,
    };
    return { [activeWorkbenchKey]: props };
  }, [
    activeWorkbenchKey,
    draft,
    errorsByClientKey,
    onDraftChange,
    onSubmitDraft,
    submitting,
  ]);

  return (
    <Layout>
      <DelayedReady ready={ready} fallback={null}>
        <div className="flex h-full min-h-0 flex-col">
          <div className="border-b border-border px-4 py-2 text-sm font-medium">
            AI 记账
          </div>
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
