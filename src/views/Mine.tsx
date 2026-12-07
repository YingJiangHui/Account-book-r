import React, { useContext, useMemo, useRef, useState } from "react";
import { useHistory } from "react-router-dom";
import Layout from "component/common/Layout";
import Context from "contexts/context";
import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "components/ui/dialog";
import { themePresets } from "lib/themeTokens";
import {
  EXPENSE_TAG_PARENTS,
  ExpenseTagParent,
  MAIN_LEDGER_ID,
  ThemeKey,
} from "lib/types";
import monetaryUnit from "lib/monetaryUnitFormat";
import {
  Archive,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "components/icons";
import { cn } from "lib/utils";

const Mine = () => {
  const history = useHistory();
  const {
    ledgers,
    setCurrentLedgerId,
    updateLedger,
    archiveLedger,
    restoreLedger,
    exportData,
    importData,
    allRecords,
    getAmount,
    categoryRecords,
    exploreTags,
    incomeTags,
    allowMultiTag,
    setAllowMultiTag,
    createExploreTag,
    createIncomeTag,
    updateExploreTag,
    updateIncomeTag,
    deleteExploreTag,
    deleteIncomeTag,
  } = useContext(Context);

  const fileRef = useRef<HTMLInputElement>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTheme, setEditTheme] = useState<ThemeKey>("gold");
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [importPayload, setImportPayload] = useState<unknown>(null);
  const [importError, setImportError] = useState("");
  const [tagParent, setTagParent] = useState<ExpenseTagParent | "收入">("衣");
  const [tagDialog, setTagDialog] = useState<
    | { mode: "create" }
    | { mode: "edit"; kind: "expense"; id: string; text: string }
    | { mode: "edit"; kind: "income"; id: string; text: string }
    | null
  >(null);
  const [tagText, setTagText] = useState("");
  const [deleteTag, setDeleteTag] = useState<
    | { kind: "expense"; id: string; text: string; count: number }
    | { kind: "income"; id: string; text: string; count: number }
    | null
  >(null);

  const active = useMemo(() => ledgers.filter((l) => !l.archived), [ledgers]);
  const archived = useMemo(() => ledgers.filter((l) => l.archived), [ledgers]);

  const parentTags = useMemo(() => {
    if (tagParent === "收入") return [];
    return exploreTags.filter((t) => t.parent === tagParent);
  }, [exploreTags, tagParent]);

  const spendOf = (ledgerId: string) => {
    const rs = allRecords.filter((r) => r.ledgerId === ledgerId);
    return getAmount(categoryRecords(rs)["-"]);
  };

  const onExport = () => {
    const data = exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `账簿备份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onPickImport = async (file: File) => {
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      setImportPayload(raw);
      setImportError("");
    } catch {
      setImportError("无法读取该文件");
      setImportPayload(null);
    }
  };

  return (
    <Layout>
      <div className="space-y-5 p-4">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 text-base font-semibold">数据</h2>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={onExport}>
              <Download className="h-4 w-4" />
              导出
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              导入
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onPickImport(file);
              e.target.value = "";
            }}
          />
          {importError ? (
            <p className="mt-2 text-sm text-[#b54a3c]">{importError}</p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">标签</h2>
            <button
              type="button"
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs",
                allowMultiTag
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-[#f7f4ec] text-muted",
              )}
              onClick={() => setAllowMultiTag(!allowMultiTag)}
            >
              子标签多选：{allowMultiTag ? "开" : "关"}
            </button>
          </div>
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
            {EXPENSE_TAG_PARENTS.map((parent) => (
              <button
                key={parent}
                type="button"
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs",
                  tagParent === parent
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-card text-muted",
                )}
                onClick={() => setTagParent(parent)}
              >
                {parent}
              </button>
            ))}
            <button
              type="button"
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs",
                tagParent === "收入"
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-card text-muted",
              )}
              onClick={() => setTagParent("收入")}
            >
              收入
            </button>
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {tagParent === "收入"
              ? incomeTags.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center gap-2 rounded-xl border border-border px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 truncate text-sm">
                      {tag.text}
                    </div>
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-primary-soft"
                      onClick={() => {
                        setTagDialog({
                          mode: "edit",
                          kind: "income",
                          id: tag.id,
                          text: tag.text,
                        });
                        setTagText(tag.text);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-primary-soft"
                      onClick={() =>
                        setDeleteTag({
                          kind: "income",
                          id: tag.id,
                          text: tag.text,
                          count: allRecords.filter(
                            (r) => r.incomeTagId === tag.id,
                          ).length,
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              : parentTags.map((tag) => (
                  <div
                    key={tag.id}
                    className="flex items-center gap-2 rounded-xl border border-border px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 truncate text-sm">
                      {tag.text}
                    </div>
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-primary-soft"
                      onClick={() => {
                        setTagDialog({
                          mode: "edit",
                          kind: "expense",
                          id: tag.id,
                          text: tag.text,
                        });
                        setTagText(tag.text);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-primary-soft"
                      onClick={() =>
                        setDeleteTag({
                          kind: "expense",
                          id: tag.id,
                          text: tag.text,
                          count: allRecords.filter((r) =>
                            (r.exploreIds || []).includes(tag.id),
                          ).length,
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
            <button
              type="button"
              className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border px-3 py-2.5 text-sm text-muted"
              onClick={() => {
                setTagDialog({ mode: "create" });
                setTagText("");
              }}
            >
              <Plus className="h-4 w-4" />
              添加{tagParent === "收入" ? "收入类型" : "子标签"}
            </button>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <h2 className="px-4 pt-4 text-base font-semibold">账本</h2>
          <div className="mt-1 divide-y divide-border">
            {active.map((ledger) => (
              <div
                key={ledger.id}
                className="flex items-center gap-2 px-2 py-1"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-primary-soft/50"
                  onClick={() => {
                    setCurrentLedgerId(ledger.id);
                    history.push("/detail");
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      background: themePresets[ledger.themeKey].primary,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {ledger.name}
                    </div>
                    <div className="text-xs text-muted">
                      支 ¥{monetaryUnit(spendOf(ledger.id), true)}
                    </div>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-2 pr-1">
                  <button
                    type="button"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                    onClick={() => {
                      setEditId(ledger.id);
                      setEditName(ledger.name);
                      setEditTheme(ledger.themeKey);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {ledger.id !== MAIN_LEDGER_ID ? (
                    <button
                      type="button"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                      onClick={() => setArchiveId(ledger.id)}
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>

        {archived.length > 0 ? (
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <h2 className="px-4 pt-4 text-base font-semibold">已归档</h2>
            <div className="mt-1 divide-y divide-border">
              {archived.map((ledger) => (
                <div
                  key={ledger.id}
                  className="flex items-center gap-2 px-2 py-1"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-3">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        background: themePresets[ledger.themeKey].primary,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {ledger.name}
                      </div>
                      <div className="text-xs text-muted">
                        支 ¥{monetaryUnit(spendOf(ledger.id), true)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                    onClick={() => restoreLedger(ledger.id)}
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <Dialog
        open={Boolean(editId)}
        onOpenChange={(open) => !open && setEditId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑账本</DialogTitle>
          </DialogHeader>
          <Input
            value={editName}
            maxLength={16}
            disabled={editId === MAIN_LEDGER_ID}
            onChange={(e) => setEditName(e.target.value)}
          />
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(Object.keys(themePresets) as ThemeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={cn(
                  "rounded-xl border px-2 py-3 text-sm",
                  editTheme === key
                    ? "border-primary ring-2 ring-primary/30"
                    : "border-border",
                )}
                style={{
                  background: themePresets[key].primarySoft,
                  color: themePresets[key].primaryDeep,
                }}
                onClick={() => setEditTheme(key)}
              >
                {themePresets[key].label}
              </button>
            ))}
          </div>
          <Button
            className="mt-4 w-full"
            onClick={() => {
              if (!editId) return;
              updateLedger(editId, {
                name:
                  editId === MAIN_LEDGER_ID
                    ? "账簿"
                    : editName.trim() || "未命名",
                themeKey: editTheme,
              });
              setEditId(null);
            }}
          >
            保存
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(archiveId)}
        onOpenChange={(open) => !open && setArchiveId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>归档这个账本？</AlertDialogTitle>
            <AlertDialogDescription>
              归档后不会出现在记账切换里，账单仍会保留，之后可以恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setArchiveId(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (archiveId) archiveLedger(archiveId);
                setArchiveId(null);
              }}
            >
              归档
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={Boolean(tagDialog)}
        onOpenChange={(open) => !open && setTagDialog(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {tagDialog?.mode === "edit"
                ? "编辑标签"
                : tagParent === "收入"
                  ? "新增收入类型"
                  : `新增「${tagParent}」子标签`}
            </DialogTitle>
          </DialogHeader>
          <Input
            value={tagText}
            maxLength={8}
            onChange={(e) => setTagText(e.target.value)}
          />
          <Button
            className="mt-4 w-full"
            disabled={!tagText.trim()}
            onClick={() => {
              const text = tagText.trim();
              if (!text || !tagDialog) return;
              if (tagDialog.mode === "create") {
                if (tagParent === "收入") createIncomeTag(text);
                else createExploreTag(text, tagParent);
              } else if (tagDialog.kind === "expense") {
                updateExploreTag(tagDialog.id, { text });
              } else {
                updateIncomeTag(tagDialog.id, text);
              }
              setTagDialog(null);
              setTagText("");
            }}
          >
            保存
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTag)}
        onOpenChange={(open) => !open && setDeleteTag(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除「{deleteTag?.text}」？</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTag && deleteTag.count > 0
                ? `有 ${deleteTag.count} 条账单使用该标签，删除后相关账单会去掉该标签。`
                : "删除后不可恢复，可随时重新添加。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTag(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deleteTag) return;
                if (deleteTag.kind === "expense") {
                  deleteExploreTag(deleteTag.id);
                } else {
                  deleteIncomeTag(deleteTag.id);
                }
                setDeleteTag(null);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(importPayload)}
        onOpenChange={(open) => !open && setImportPayload(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>用文件覆盖当前数据？</AlertDialogTitle>
            <AlertDialogDescription>
              导入会替换现有账单、标签和账本，请确认已导出备份。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setImportPayload(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  await importData(importPayload);
                  setImportPayload(null);
                  window.location.reload();
                } catch (e) {
                  setImportError(e instanceof Error ? e.message : "导入失败");
                  setImportPayload(null);
                }
              }}
            >
              确认覆盖
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default Mine;
