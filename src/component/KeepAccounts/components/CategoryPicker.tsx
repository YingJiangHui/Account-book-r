import React, {
  FC,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Plus, X } from "components/icons";
import Context from "contexts/context";
import MainTagIcon from "lib/mainTagIcon";
import { BaseCategory, ExploreTag, isOverlayMainTag } from "lib/types";
import { cn } from "lib/utils";
import { Button } from "components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "components/ui/dialog";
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

const LONG_PRESS_MS = 520;

/** 禁止长按系统选中 / iOS 呼出菜单 */
const TAG_NO_SELECT_STYLE = {
  WebkitUserSelect: "none",
  userSelect: "none",
  WebkitTouchCallout: "none",
  WebkitUserDrag: "none",
  touchAction: "manipulation",
} as React.CSSProperties;

const clearTextSelection = () => {
  const selection = window.getSelection?.();
  if (selection && selection.rangeCount > 0) {
    selection.removeAllRanges();
  }
};

type Props = {
  category: Category;
  base: BaseCategory;
  exploreId: string;
  overlayExploreId: string;
  incomeTagId: string;
  onChange: (value: {
    base?: BaseCategory;
    exploreId?: string;
    overlayExploreId?: string;
    incomeTagId?: string;
  }) => void;
};

type MainTagButtonProps = {
  id: string;
  name: string;
  selected: boolean;
  onSelect: () => void;
  onLongPress: () => void;
};

const MainTagButton: FC<MainTagButtonProps> = ({
  id,
  name,
  selected,
  onSelect,
  onLongPress,
}) => {
  const timerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <button
      type="button"
      className={cn(
        "tag-no-select flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border text-xs select-none",
        selected
          ? "border-primary bg-primary text-white"
          : "border-border bg-[#f7f4ec] text-muted",
      )}
      style={TAG_NO_SELECT_STYLE}
      onPointerDown={(e) => {
        clearTextSelection();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        longPressedRef.current = false;
        clearTimer();
        timerRef.current = window.setTimeout(() => {
          longPressedRef.current = true;
          clearTextSelection();
          onLongPress();
        }, LONG_PRESS_MS);
      }}
      onPointerUp={() => {
        clearTimer();
        clearTextSelection();
      }}
      onPointerLeave={clearTimer}
      onPointerCancel={clearTimer}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        clearTextSelection();
        onLongPress();
      }}
      onClick={() => {
        if (longPressedRef.current) return;
        onSelect();
      }}
    >
      <MainTagIcon id={id} className="h-4 w-4 pointer-events-none" />
      <span className="pointer-events-none max-w-full truncate px-0.5 text-[11px]">
        {name}
      </span>
    </button>
  );
};

type SubTagChipProps = {
  tag: ExploreTag;
  selected: boolean;
  onSelect: () => void;
  onDeleteRequest: () => void;
};

const SubTagChip: FC<SubTagChipProps> = ({
  tag,
  selected,
  onSelect,
  onDeleteRequest,
}) => {
  return (
    <div
      className="tag-no-select relative select-none"
      style={TAG_NO_SELECT_STYLE}
    >
      <button
        type="button"
        className={cn(
          "tag-no-select w-full rounded-xl border px-2 py-2.5 text-xs select-none",
          selected
            ? "border-primary bg-primary-soft text-primary-deep"
            : "border-border bg-card text-foreground",
        )}
        style={TAG_NO_SELECT_STYLE}
        onContextMenu={(e) => {
          e.preventDefault();
          clearTextSelection();
        }}
        onClick={onSelect}
      >
        <span className="pointer-events-none">{tag.text}</span>
      </button>
      <button
        type="button"
        aria-label={`删除${tag.text}`}
        className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted shadow-sm"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onDeleteRequest();
        }}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
};

const CategoryPicker: FC<Props> = ({
  category,
  base,
  exploreId,
  overlayExploreId,
  incomeTagId,
  onChange,
}) => {
  const {
    exploreTags,
    incomeTags,
    mainTags,
    allRecords,
    createExploreTag,
    createIncomeTag,
    deleteExploreTag,
    findExploreTag,
    findMainTag,
  } = useContext(Context);
  const [subDialogParent, setSubDialogParent] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ExploreTag | null>(null);

  useEffect(() => {
    if (!subDialogParent) return;
    if (!mainTags.some((tag) => tag.id === subDialogParent)) {
      setSubDialogParent(null);
    }
  }, [mainTags, subDialogParent]);

  const parentTags = useMemo(
    () =>
      subDialogParent
        ? exploreTags.filter((t) => t.parent === subDialogParent)
        : [],
    [exploreTags, subDialogParent],
  );

  const selectedBaseSub = exploreId ? findExploreTag(exploreId) : undefined;
  const selectedOverlaySub = overlayExploreId
    ? findExploreTag(overlayExploreId)
    : undefined;
  const overlayParent = selectedOverlaySub?.parent || "";

  const linkedCount = useMemo(() => {
    if (!pendingDelete) return 0;
    return allRecords.filter(
      (r) =>
        r.exploreId === pendingDelete.id ||
        r.overlayExploreId === pendingDelete.id,
    ).length;
  }, [allRecords, pendingDelete]);

  const openSubDialog = (parentId: string) => {
    if (isOverlayMainTag(parentId)) {
      setSubDialogParent(parentId);
      return;
    }
    // 打开衣食住行子弹时选中该 base，但保留叠加子标签
    const keepExplore =
      exploreId && findExploreTag(exploreId)?.parent === parentId
        ? exploreId
        : "";
    onChange({
      base: parentId,
      exploreId: keepExplore,
      incomeTagId: "",
    });
    setSubDialogParent(parentId);
  };

  /** 衣食住行：互斥；不影响 overlayExploreId */
  const selectBase = (id: string) => {
    if (isOverlayMainTag(id)) return;
    const nextBase = base === id ? "" : id;
    if (!nextBase) {
      onChange({ base: "", exploreId: "", incomeTagId: "" });
      return;
    }
    const keepExplore =
      exploreId && findExploreTag(exploreId)?.parent === nextBase
        ? exploreId
        : "";
    onChange({ base: nextBase, exploreId: keepExplore, incomeTagId: "" });
  };

  /** 探索/其他：与衣食住行并存；已选中则再点取消叠加 */
  const selectOverlay = (id: string) => {
    if (overlayParent === id) {
      onChange({ overlayExploreId: "" });
      return;
    }
    openSubDialog(id);
  };

  const selectSubTag = (tag: ExploreTag) => {
    if (isOverlayMainTag(tag.parent)) {
      const next = overlayExploreId === tag.id ? "" : tag.id;
      onChange({
        overlayExploreId: next,
        incomeTagId: "",
      });
      return;
    }
    const nextExploreId = exploreId === tag.id ? "" : tag.id;
    onChange({
      base: tag.parent,
      exploreId: nextExploreId,
      incomeTagId: "",
    });
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    deleteExploreTag(id);
    if (exploreId === id) onChange({ exploreId: "" });
    if (overlayExploreId === id) onChange({ overlayExploreId: "" });
    setPendingDelete(null);
  };

  const parentName = subDialogParent
    ? findMainTag(subDialogParent)?.name || subDialogParent
    : "";

  const currentSubId = subDialogParent
    ? isOverlayMainTag(subDialogParent)
      ? overlayExploreId
      : exploreId
    : "";

  const selectedChips = [selectedBaseSub, selectedOverlaySub].filter(
    Boolean,
  ) as ExploreTag[];

  /** 学会提示：创建过对应账单后不再显示 */
  const { showOverlayHint, showLongPressHint } = useMemo(() => {
    let learnedBaseSub = false;
    let learnedOverlayCombo = false;
    for (const record of allRecords) {
      if (record.category !== "-") continue;
      if (record.base && record.exploreId) learnedBaseSub = true;
      if (record.base && record.overlayExploreId) learnedOverlayCombo = true;
      if (learnedBaseSub && learnedOverlayCombo) break;
    }
    return {
      showOverlayHint: !learnedOverlayCombo,
      showLongPressHint: !learnedBaseSub,
    };
  }, [allRecords]);

  const showHintRow = showOverlayHint || showLongPressHint;

  if (category === "+") {
    return (
      <div
        className="tag-no-select mb-1 mt-1 space-y-2 pt-1 select-none"
        style={TAG_NO_SELECT_STYLE}
      >
        <div className="grid grid-cols-4 gap-2">
          {incomeTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className={cn(
                "tag-no-select flex h-14 flex-col items-center justify-center rounded-xl border text-xs select-none",
                incomeTagId === tag.id
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-[#f7f4ec] text-muted",
              )}
              style={TAG_NO_SELECT_STYLE}
              onContextMenu={(e) => {
                e.preventDefault();
                clearTextSelection();
              }}
              onPointerDown={clearTextSelection}
              onClick={() =>
                onChange({
                  incomeTagId: tag.id,
                  base: "",
                  exploreId: "",
                  overlayExploreId: "",
                })
              }
            >
              <span className="pointer-events-none">{tag.text}</span>
            </button>
          ))}
          <button
            type="button"
            className="tag-no-select flex h-14 flex-col items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted select-none"
            style={TAG_NO_SELECT_STYLE}
            onContextMenu={(e) => {
              e.preventDefault();
              clearTextSelection();
            }}
            onClick={() => setAddOpen(true)}
          >
            <Plus className="mb-0.5 h-4 w-4 pointer-events-none" />
            <span className="pointer-events-none">添加</span>
          </button>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新增收入类型</DialogTitle>
            </DialogHeader>
            <Input
              value={newName}
              maxLength={6}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Button
              className="mt-3 w-full"
              disabled={!newName.trim()}
              onClick={() => {
                const tag = createIncomeTag(newName.trim());
                onChange({
                  incomeTagId: tag.id,
                  base: "",
                  exploreId: "",
                  overlayExploreId: "",
                });
                setNewName("");
                setAddOpen(false);
              }}
            >
              保存
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div
      className="tag-no-select mb-1 mt-1 space-y-1.5 pb-1 pt-1 select-none"
      style={TAG_NO_SELECT_STYLE}
    >
      <div className="flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {mainTags.map((item) => {
          const overlay = isOverlayMainTag(item.id);
          const selected = overlay
            ? overlayParent === item.id || subDialogParent === item.id
            : base === item.id;
          return (
            <MainTagButton
              key={item.id}
              id={item.id}
              name={item.name}
              selected={selected}
              onSelect={() =>
                overlay ? selectOverlay(item.id) : selectBase(item.id)
              }
              onLongPress={() => openSubDialog(item.id)}
            />
          );
        })}
      </div>

      {selectedChips.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 px-0.5">
          {selectedChips.map((sub) => (
            <span
              key={sub.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-primary/20 bg-primary-soft px-2.5 py-0.5 text-[11px] text-primary-deep"
            >
              <button
                type="button"
                className="min-w-0 truncate bg-transparent p-0 text-inherit"
                onClick={() => openSubDialog(sub.parent)}
              >
                {sub.text}
              </button>
              <button
                type="button"
                aria-label={`清除${sub.text}`}
                className="shrink-0 bg-transparent p-0 text-inherit"
                onClick={() =>
                  onChange(
                    isOverlayMainTag(sub.parent)
                      ? { overlayExploreId: "" }
                      : { exploreId: "" },
                  )
                }
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      {showHintRow ? (
        <div className="px-0.5 text-[11px] text-muted">
          {showOverlayHint ? <span>探索/其他可与衣食住行同选；</span> : null}
          {showLongPressHint ? (
            <span className="whitespace-nowrap">长按选子标签</span>
          ) : null}
        </div>
      ) : null}

      <Dialog
        open={Boolean(subDialogParent)}
        onOpenChange={(open) => !open && setSubDialogParent(null)}
      >
        <DialogContent className="max-h-[70vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>选择「{parentName}」子标签</DialogTitle>
          </DialogHeader>
          <p className="mb-2 text-xs text-muted">可选；再点一次可取消选中</p>
          <div className="grid grid-cols-3 gap-3">
            {parentTags.map((tag) => (
              <SubTagChip
                key={tag.id}
                tag={tag}
                selected={currentSubId === tag.id}
                onSelect={() => {
                  selectSubTag(tag);
                  setSubDialogParent(null);
                }}
                onDeleteRequest={() => setPendingDelete(tag)}
              />
            ))}
            <button
              type="button"
              className="rounded-xl border border-dashed border-border px-2 py-2.5 text-xs text-muted"
              onClick={() => setAddOpen(true)}
            >
              + 添加
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增「{parentName}」子标签</DialogTitle>
          </DialogHeader>
          <Input
            value={newName}
            maxLength={8}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Button
            className="mt-3 w-full"
            disabled={!newName.trim() || !subDialogParent}
            onClick={() => {
              if (!subDialogParent) return;
              const tag = createExploreTag(newName.trim(), subDialogParent);
              selectSubTag(tag);
              setNewName("");
              setAddOpen(false);
              setSubDialogParent(null);
            }}
          >
            保存
          </Button>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              删除子标签「{pendingDelete?.text}」？
            </AlertDialogTitle>
            <AlertDialogDescription>
              {linkedCount > 0
                ? `有 ${linkedCount} 条账单使用该标签，删除后账单会去掉子标签，大类仍保留。`
                : "删除后不可恢复，可随时重新添加。"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingDelete(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CategoryPicker;
