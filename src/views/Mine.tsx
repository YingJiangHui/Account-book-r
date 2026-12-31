import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useHistory } from "react-router-dom";
import Layout from "component/common/Layout";
import DelayedReady from "component/common/DelayedReady";
import { MinePageSkeleton } from "component/common/Skeleton";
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
import {
  Archive,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserRound,
} from "components/icons";
import MainTagIcon from "lib/mainTagIcon";
import ThemeColorPicker from "component/ThemeColorPicker";
import {
  applyBackup,
  BackupPayload,
  buildBackupZipBlob,
  downloadBlob,
  parseBackupFile,
} from "lib/backupZip";
import { ExploreTag } from "lib/types";
import {
  applyPullToAppData,
  beginLogtoLogin,
  buildSyncPushFromAppData,
  fetchMe,
  ensureAccessToken,
  isLoggedIn,
  isLogtoConfigured,
  logout,
  logtoPasskeyAddUrl,
  logtoPasskeyManageUrl,
  syncPull,
  syncPush,
} from "lib/sync";
import { getData } from "lib/db";
import { newUlid } from "lib/ulid";

const Mine = () => {
  const history = useHistory();
  const {
    ledgers,
    setCurrentLedgerId,
    updateLedger,
    archiveLedger,
    restoreLedger,
    deleteLedger,
    allRecords,
    getAmount,
    categoryRecords,
    mainTags,
    exploreTags,
    createMainTag,
    updateMainTag,
    deleteMainTag,
    createExploreTag,
    deleteExploreTag,
    importData,
  } = useContext(Context);

  const fileRef = useRef<HTMLInputElement>(null);
  const [loggedIn, setLoggedIn] = useState(() => isLoggedIn());
  const [syncHint, setSyncHint] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [meEmail, setMeEmail] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editTheme, setEditTheme] = useState<ThemeKey>("gold");
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [deleteLedgerId, setDeleteLedgerId] = useState<string | null>(null);
  const [importPayload, setImportPayload] = useState<BackupPayload | null>(
    null,
  );
  const [importError, setImportError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [mainName, setMainName] = useState("");
  const [editMainId, setEditMainId] = useState<string | null>(null);
  const [editMainName, setEditMainName] = useState("");
  const [deleteMainId, setDeleteMainId] = useState<string | null>(null);
  const [addSubName, setAddSubName] = useState("");
  const [pendingDeleteSub, setPendingDeleteSub] = useState<ExploreTag | null>(
    null,
  );

  const deleteMain = mainTags.find((tag) => tag.id === deleteMainId);
  const editMain = mainTags.find((tag) => tag.id === editMainId);
  const deletingLedger = ledgers.find((ledger) => ledger.id === deleteLedgerId);
  const deleteLedgerRecordCount = useMemo(() => {
    if (!deleteLedgerId) return 0;
    return allRecords.filter((record) => record.ledgerId === deleteLedgerId)
      .length;
  }, [allRecords, deleteLedgerId]);
  const deleteMainRecordCount = useMemo(() => {
    if (!deleteMainId) return 0;
    return allRecords.filter((record) => record.base === deleteMainId).length;
  }, [allRecords, deleteMainId]);
  const deleteMainChildCount = useMemo(() => {
    if (!deleteMainId) return 0;
    return exploreTags.filter((tag) => tag.parent === deleteMainId).length;
  }, [exploreTags, deleteMainId]);
  const deleteSubLinkedCount = useMemo(() => {
    if (!pendingDeleteSub) return 0;
    return allRecords.filter(
      (record) =>
        record.exploreId === pendingDeleteSub.id ||
        record.overlayExploreId === pendingDeleteSub.id,
    ).length;
  }, [allRecords, pendingDeleteSub]);
  const childrenByParent = useMemo(() => {
    const map: { [parentId: string]: ExploreTag[] } = {};
    exploreTags.forEach((tag) => {
      if (!map[tag.parent]) map[tag.parent] = [];
      map[tag.parent].push(tag);
    });
    return map;
  }, [exploreTags]);
  const editMainChildren = editMainId ? childrenByParent[editMainId] || [] : [];

  const active = useMemo(() => ledgers.filter((l) => !l.archived), [ledgers]);
  const archived = useMemo(() => ledgers.filter((l) => l.archived), [ledgers]);

  const spendOf = (ledgerId: string) => {
    const rs = allRecords.filter((r) => r.ledgerId === ledgerId);
    return getAmount(categoryRecords(rs)["-"]);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isLoggedIn()) {
        if (!cancelled) {
          setLoggedIn(false);
          setMeEmail(null);
        }
        return;
      }
      const token = await ensureAccessToken();
      if (cancelled) return;
      if (!token) {
        setLoggedIn(false);
        setMeEmail(null);
        return;
      }
      setLoggedIn(true);
      try {
        const me = (await fetchMe()) as { email?: string | null };
        if (!cancelled) setMeEmail(me?.email || null);
      } catch {
        if (!cancelled) setMeEmail(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  const onLogin = async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSyncHint("当前离线，无法登录；本地账本仍可继续使用");
      return;
    }
    setLoginBusy(true);
    setSyncHint("");
    try {
      await beginLogtoLogin();
    } catch (error) {
      setSyncHint(error instanceof Error ? error.message : "无法跳转登录");
      setLoginBusy(false);
      throw error;
    }
  };

  const onLogout = () => {
    setLoggedIn(false);
    setMeEmail(null);
    setSyncHint("已退出云同步，本地账本仍可用");
    logout();
  };

  /** 登录后把本机 AppData 推到服务端，再拉取并合并到本地。未登录不访问 API。 */
  const onSyncNow = async () => {
    if (!isLoggedIn()) {
      setSyncHint("请先登录后再同步");
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSyncHint("当前离线：本地账目仍可用，联网后再同步到云端");
      return;
    }
    setSyncHint("同步中…");
    try {
      const data = getData();
      await syncPush(buildSyncPushFromAppData(data), newUlid());
      const pulled = await syncPull();
      if (pulled) {
        const merged = applyPullToAppData(getData(), pulled);
        await importData(merged);
      }
      setSyncHint("同步完成");
    } catch (error) {
      const offline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      setSyncHint(
        offline
          ? "当前离线：同步已跳过，本地修改保留在本机"
          : error instanceof Error
            ? error.message
            : "同步失败",
      );
    }
  };

  const onExport = async () => {
    setExporting(true);
    try {
      const blob = await buildBackupZipBlob();
      downloadBlob(
        blob,
        `账簿备份-${new Date().toISOString().slice(0, 10)}.zip`,
      );
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "导出失败");
      throw error;
    } finally {
      setExporting(false);
    }
  };

  const onPickImport = async (file: File) => {
    try {
      const payload = await parseBackupFile(file);
      setImportPayload(payload);
      setImportError("");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "无法读取该文件");
      setImportPayload(null);
      throw error;
    }
  };

  return (
    <Layout>
      <DelayedReady skeleton={<MinePageSkeleton />}>
        <div className="space-y-5 p-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-1 text-base font-semibold">云同步</h2>
            <p className="mb-3 text-xs text-muted">
              未登录时仅使用本机
              IndexedDB；登录后可与个人云端同步（本版不含共享账本）。本地记账、改账、删账离线可用；云同步、登录与
              AI 记账需要网络。
            </p>
            {loggedIn ? (
              <div className="space-y-2">
                <p className="text-sm text-muted">
                  已登录{meEmail ? ` · ${meEmail}` : ""}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" onClick={() => void onSyncNow()}>
                    立即同步
                  </Button>
                  <Button variant="secondary" onClick={onLogout}>
                    退出登录
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    variant="outline"
                    onClick={() => {
                      window.location.assign(logtoPasskeyAddUrl());
                    }}
                  >
                    添加通行密钥
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      window.location.assign(logtoPasskeyManageUrl());
                    }}
                  >
                    管理通行密钥
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                disabled={loginBusy || !isLogtoConfigured()}
                onClick={() => void onLogin()}
              >
                <UserRound className="h-4 w-4" />
                {loginBusy
                  ? "跳转中…"
                  : isLogtoConfigured()
                    ? "登录 Logto"
                    : "未配置 Logto"}
              </Button>
            )}
            {syncHint ? (
              <p className="mt-2 text-sm text-muted">{syncHint}</p>
            ) : null}
            {!isLogtoConfigured() ? (
              <p className="mt-2 text-xs text-muted">
                在 `.env` 配置 `REACT_APP_LOGTO_ENDPOINT` 与
                `REACT_APP_LOGTO_APP_ID` 后可用。
              </p>
            ) : null}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 text-base font-semibold">数据</h2>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                disabled={exporting}
                onClick={() => void onExport()}
              >
                <Download className="h-4 w-4" />
                {exporting ? "导出中…" : "导出"}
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
              accept="application/zip,.zip,application/json,.json"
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
            <h2 className="text-base font-semibold">主标签</h2>
            <p className="mt-1 text-xs text-muted">
              记账时横向排列。点编辑可改名并管理子标签；记账面板仅可新增子标签。
            </p>
            <div className="mt-3 flex gap-2">
              <Input
                value={mainName}
                maxLength={6}
                placeholder="新主标签"
                onChange={(e) => setMainName(e.target.value)}
              />
              <Button
                disabled={!mainName.trim()}
                onClick={() => {
                  createMainTag(mainName.trim());
                  setMainName("");
                }}
              >
                添加
              </Button>
            </div>
            <div className="mt-3 divide-y divide-border">
              {mainTags.map((tag) => (
                <div key={tag.id} className="flex items-center gap-2 py-2">
                  <MainTagIcon id={tag.id} />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {tag.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-muted">
                    {(childrenByParent[tag.id] || []).length} 个子标签
                  </span>
                  <button
                    type="button"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                    onClick={() => {
                      setEditMainId(tag.id);
                      setEditMainName(tag.name);
                      setAddSubName("");
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                    onClick={() => setDeleteMainId(tag.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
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
                      <>
                        <button
                          type="button"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                          onClick={() => setArchiveId(ledger.id)}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                          onClick={() => setDeleteLedgerId(ledger.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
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
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                      onClick={() => restoreLedger(ledger.id)}
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                      onClick={() => setDeleteLedgerId(ledger.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </DelayedReady>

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
          <ThemeColorPicker
            className="mt-3"
            value={editTheme}
            onChange={setEditTheme}
          />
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

      <Dialog
        open={Boolean(editMainId)}
        onOpenChange={(open) => {
          if (!open) {
            setEditMainId(null);
            setAddSubName("");
          }
        }}
      >
        <DialogContent className="max-h-[75vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>编辑「{editMain?.name}」</DialogTitle>
          </DialogHeader>
          <label className="mb-1 block text-xs text-muted">名称</label>
          <Input
            value={editMainName}
            maxLength={6}
            onChange={(e) => setEditMainName(e.target.value)}
          />
          <Button
            className="mt-3 w-full"
            disabled={!editMainName.trim()}
            onClick={() => {
              if (!editMainId) return;
              updateMainTag(editMainId, editMainName);
            }}
          >
            保存名称
          </Button>

          <div className="mt-5 border-t border-border pt-4">
            <h3 className="text-sm font-medium text-foreground">子标签</h3>
            <p className="mt-0.5 text-[11px] text-muted">
              在此增删；删除有账单关联时会去掉账单上的子标签。
            </p>
            <div className="mt-3 flex gap-2">
              <Input
                value={addSubName}
                maxLength={8}
                placeholder="新子标签"
                onChange={(e) => setAddSubName(e.target.value)}
              />
              <Button
                disabled={!addSubName.trim() || !editMainId}
                onClick={() => {
                  if (!editMainId) return;
                  createExploreTag(addSubName.trim(), editMainId);
                  setAddSubName("");
                }}
              >
                <Plus className="h-4 w-4" />
                添加
              </Button>
            </div>
            <ul className="mt-3 divide-y divide-border">
              {editMainChildren.length === 0 ? (
                <li className="py-2 text-xs text-muted">暂无子标签</li>
              ) : (
                editMainChildren.map((sub) => (
                  <li
                    key={sub.id}
                    className="flex items-center gap-2 py-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 truncate">{sub.text}</span>
                    <button
                      type="button"
                      aria-label={`删除子标签${sub.text}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-transparent text-muted hover:bg-primary-soft hover:text-foreground"
                      onClick={() => setPendingDeleteSub(sub)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteMainId)}
        onOpenChange={(open) => !open && setDeleteMainId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除主标签「{deleteMain?.name}」？
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteMainRecordCount > 0 || deleteMainChildCount > 0
                ? `有 ${deleteMainRecordCount} 条账单、${deleteMainChildCount} 个子标签。删除后这些账单会去掉该主标签和对应子标签。`
                : "删除后不可恢复，可随时重新添加。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteMainId(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteMainId) deleteMainTag(deleteMainId);
                setDeleteMainId(null);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={Boolean(pendingDeleteSub)}
        onOpenChange={(open) => !open && setPendingDeleteSub(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除子标签「{pendingDeleteSub?.text}」？
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteSubLinkedCount > 0
                ? `有 ${deleteSubLinkedCount} 条账单使用该标签，删除后账单会去掉子标签，大类仍保留。`
                : "删除后不可恢复，可随时重新添加。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingDeleteSub(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDeleteSub) deleteExploreTag(pendingDeleteSub.id);
                setPendingDeleteSub(null);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
        open={Boolean(deleteLedgerId)}
        onOpenChange={(open) => !open && setDeleteLedgerId(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除账本「{deletingLedger?.name}」？
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteLedgerRecordCount > 0
                ? `将永久删除该账本及其中 ${deleteLedgerRecordCount} 条账单，不可恢复。`
                : "将永久删除该账本，不可恢复。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteLedgerId(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteLedgerId) deleteLedger(deleteLedgerId);
                setDeleteLedgerId(null);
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
              导入会替换现有账单、标签、账本和凭证图片，请确认已导出备份。
              {importPayload
                ? `（含 ${importPayload.vouchers.size} 张凭证）`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setImportPayload(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                try {
                  if (!importPayload) return;
                  await applyBackup(importPayload);
                  setImportPayload(null);
                  window.location.reload();
                } catch (e) {
                  setImportError(e instanceof Error ? e.message : "导入失败");
                  setImportPayload(null);
                  throw e;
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
