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
import { MAIN_LEDGER_ID, ThemeKey } from "lib/types";
import monetaryUnit from "lib/monetaryUnitFormat";
import { Archive, Download, Pencil, RotateCcw, Upload } from "components/icons";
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
  } = useContext(Context);

  const fileRef = useRef<HTMLInputElement>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTheme, setEditTheme] = useState<ThemeKey>("gold");
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [importPayload, setImportPayload] = useState<unknown>(null);
  const [importError, setImportError] = useState("");

  const active = useMemo(() => ledgers.filter((l) => !l.archived), [ledgers]);
  const archived = useMemo(() => ledgers.filter((l) => l.archived), [ledgers]);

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
