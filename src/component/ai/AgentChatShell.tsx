import React, { FC, useContext, useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import dayjs from "dayjs";
import { Button } from "components/ui/button";
import { ImageIcon, Plus, Sparkles } from "components/icons";
import ImagePreview from "component/common/ImagePreview";
import Context from "contexts/context";
import { moneyFormat } from "lib/money";
import { PostedRecordSnapshot } from "lib/llmChat";
import { cn } from "lib/utils";
import BookkeepingDraftWorkbench, {
  BookkeepingDraftWorkbenchProps,
} from "./BookkeepingDraftWorkbench";

export type AgentChatPart =
  | { type: "text"; text: string }
  | { type: "image"; url: string; voucherId?: string; alt?: string }
  | {
      type: "draftWorkbench";
      /** Workbench 由宿主注入 props，消息只占槽位 */
      workbenchKey: string;
    }
  | { type: "postedRecords"; records: PostedRecordSnapshot[] };

export type AgentChatMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  parts: AgentChatPart[];
};

export type AgentChatShellProps = {
  messages: AgentChatMessage[];
  onSendText: (text: string) => Promise<void> | void;
  onSendImage: (file: File) => Promise<void> | void;
  sending?: boolean;
  placeholder?: string;
  className?: string;
  /** workbenchKey → Workbench props */
  workbenches?: Record<string, BookkeepingDraftWorkbenchProps>;
  emptyHint?: string;
};

const PostedRecordsCard: FC<{ records: PostedRecordSnapshot[] }> = ({
  records,
}) => {
  const { findRecord, recordLabel } = useContext(Context);
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border bg-card">
      <div className="border-b border-border px-3 py-2 text-xs text-muted">
        已入账 {records.length} 条，点击可查看详情
      </div>
      <ul>
        {records.map((snap) => {
          const live = findRecord(String(snap.id));
          const record = live || {
            id: String(snap.id),
            amount: snap.amount,
            note: snap.note,
            category: snap.category,
            createAt: snap.createAt,
            base: "",
            exploreId: "",
            overlayExploreId: "",
            incomeTagId: "",
            ledgerId: "",
            voucherIds: [],
          };
          const body = (
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">
                  {live ? recordLabel(record) : snap.note || "未填备注"}
                </div>
                <div className="truncate text-xs text-muted">
                  {record.createAt
                    ? dayjs(record.createAt).format("MM-DD HH:mm")
                    : "未填时间"}
                  {record.note ? ` · ${record.note}` : ""}
                </div>
              </div>
              <div className="shrink-0 text-sm font-semibold">
                {record.category === "+" ? "+" : "-"}
                {moneyFormat(record.amount)}
              </div>
            </div>
          );
          if (!live) {
            return (
              <li
                key={snap.id}
                className="border-t border-border text-muted first:border-t-0"
              >
                {body}
                <div className="px-3 pb-2 text-xs">记录不存在</div>
              </li>
            );
          }
          return (
            <li
              key={snap.id}
              className="border-t border-border first:border-t-0"
            >
              <NavLink to={`/detail/record/${String(snap.id)}`}>{body}</NavLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const AgentChatShell: FC<AgentChatShellProps> = ({
  messages,
  onSendText,
  onSendImage,
  sending = false,
  placeholder = "描述一笔消费，或粘贴截图…",
  className,
  workbenches = {},
  emptyHint = "发截图或口语，自动拆成多条账目",
}) => {
  const [text, setText] = useState("");
  const [listPad, setListPad] = useState(0);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const shouldPinRef = useRef(false);
  const pinningRef = useRef(false);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const syncPad = () => {
      if (!messages.length) {
        setListPad(0);
        return;
      }
      const lastUser = [...messages]
        .reverse()
        .find((msg) => msg.role === "user");
      const targetId = (lastUser || messages[messages.length - 1]).id;
      const node = el.querySelector(
        `[data-message-id="${targetId}"]`,
      ) as HTMLElement | null;
      if (!node) {
        setListPad(0);
        return;
      }
      const listRect = el.getBoundingClientRect();
      const nodeTop =
        node.getBoundingClientRect().top - listRect.top + el.scrollTop;
      const spacer = el.querySelector("[data-chat-pad]") as HTMLElement | null;
      const contentBottom = spacer
        ? spacer.getBoundingClientRect().top - listRect.top + el.scrollTop
        : el.scrollHeight;
      const contentBelow = contentBottom - nodeTop;
      const nextPad = Math.max(0, Math.round(el.clientHeight - contentBelow));
      setListPad((prev) => (Math.abs(prev - nextPad) <= 1 ? prev : nextPad));
    };
    shouldPinRef.current = true;
    syncPad();
    window.addEventListener("resize", syncPad);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncPad())
        : null;
    observer?.observe(el);
    Array.from(el.children).forEach((child) => {
      if ((child as HTMLElement).dataset.chatPad) return;
      observer?.observe(child);
    });
    return () => {
      window.removeEventListener("resize", syncPad);
      observer?.disconnect();
    };
  }, [messages, sending]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const onScroll = () => {
      if (pinningRef.current) return;
      shouldPinRef.current = false;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!shouldPinRef.current) return;
    const pinAnchor = () => {
      const el = listRef.current;
      if (!el || !messages.length) return;
      const lastUser = [...messages]
        .reverse()
        .find((msg) => msg.role === "user");
      const targetId = (lastUser || messages[messages.length - 1]).id;
      const node = el.querySelector(
        `[data-message-id="${targetId}"]`,
      ) as HTMLElement | null;
      if (!node) return;
      const listRect = el.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      pinningRef.current = true;
      el.scrollTop += nodeRect.top - listRect.top;
      pinningRef.current = false;
    };
    pinAnchor();
    const frame = window.requestAnimationFrame(() => {
      if (!shouldPinRef.current) return;
      pinAnchor();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, sending, listPad]);

  const submitText = async () => {
    const value = text.trim();
    if (!value || sending) return;
    setText("");
    await onSendText(value);
  };

  return (
    <div
      className={cn("flex h-full min-h-0 flex-col bg-background", className)}
    >
      <div
        ref={listRef}
        className="min-h-0 flex-1 space-y-3 overflow-auto px-3 py-4"
      >
        {!messages.length ? (
          <div className="mx-auto mt-10 max-w-sm text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-[var(--theme-color,#9a7b1a)]">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="text-sm font-medium text-foreground">
              {emptyHint}
            </div>
            <div className="mt-1 text-xs text-muted">
              识别结果可合并、共用凭证，提交后写入本地账本
            </div>
          </div>
        ) : null}
        {messages.map((msg) => (
          <div
            key={msg.id}
            data-message-id={msg.id}
            className={cn(
              "flex",
              msg.role === "user" ? "justify-end" : "justify-start",
            )}
          >
            <div
              className={cn(
                msg.parts.some(
                  (part) =>
                    part.type === "draftWorkbench" ||
                    part.type === "postedRecords",
                )
                  ? "w-full max-w-full space-y-2"
                  : "max-w-[92%] space-y-2",
                msg.role === "user" ? "items-end" : "items-start",
              )}
            >
              {msg.parts.map((part, idx) => {
                if (part.type === "text") {
                  return (
                    <div
                      key={`${msg.id}-t-${idx}`}
                      className={cn(
                        "whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "bg-[var(--theme-color,#9a7b1a)] text-white"
                          : msg.role === "system"
                            ? "bg-muted/40 text-muted"
                            : "border border-border bg-card text-foreground",
                      )}
                    >
                      {part.text}
                    </div>
                  );
                }
                if (part.type === "image") {
                  return (
                    <button
                      key={`${msg.id}-i-${idx}`}
                      type="button"
                      className="overflow-hidden rounded-2xl border border-border bg-card"
                      onClick={() => setPreviewSrc(part.url)}
                    >
                      <img
                        src={part.url}
                        alt={part.alt || "图片"}
                        className="max-h-56 max-w-full object-contain"
                      />
                    </button>
                  );
                }
                if (part.type === "postedRecords") {
                  return (
                    <PostedRecordsCard
                      key={`${msg.id}-p-${idx}`}
                      records={part.records}
                    />
                  );
                }
                if (part.type !== "draftWorkbench") return null;
                const wb = workbenches[part.workbenchKey];
                if (!wb) {
                  return (
                    <div
                      key={`${msg.id}-w-${idx}`}
                      className="rounded-2xl border border-dashed border-border px-3 py-4 text-xs text-muted"
                    >
                      该批草稿已提交或作废
                    </div>
                  );
                }
                return (
                  <BookkeepingDraftWorkbench
                    key={`${msg.id}-w-${idx}`}
                    compact
                    {...wb}
                  />
                );
              })}
            </div>
          </div>
        ))}
        {sending ? <div className="text-xs text-muted">正在识别…</div> : null}
        {messages.length ? (
          <div aria-hidden data-chat-pad="" style={{ height: listPad }} />
        ) : null}
      </div>

      <div className="border-t border-border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-muted hover:bg-primary-soft"
            disabled={sending}
            onClick={() => fileRef.current?.click()}
            aria-label="上传截图"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <textarea
            className="h-10 max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm leading-5 outline-none focus:ring-1 focus:ring-[var(--theme-color,#9a7b1a)]"
            rows={1}
            value={text}
            disabled={sending}
            placeholder={placeholder}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submitText();
              }
            }}
          />
          <Button
            type="button"
            size="sm"
            className="h-10 min-h-10"
            style={{ height: 40 }}
            disabled={sending || !text.trim()}
            onClick={() => void submitText()}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            发送
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onSendImage(file);
            e.target.value = "";
          }}
        />
      </div>
      {previewSrc ? (
        <ImagePreview
          src={previewSrc}
          alt="图片预览"
          onClose={() => setPreviewSrc(null)}
        />
      ) : null}
    </div>
  );
};

export default AgentChatShell;
