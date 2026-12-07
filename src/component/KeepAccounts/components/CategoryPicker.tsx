import React, {
  FC,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Bike,
  Cross,
  Home,
  Plus,
  Shirt,
  Sparkles,
  UtensilsCrossed,
  X,
} from "components/icons";
import Context from "contexts/context";
import { BaseCategory, ExploreTag, ExpenseTagParent } from "lib/types";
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

const baseMeta: {
  key: Exclude<BaseCategory, "">;
  label: string;
  icon: React.ReactNode;
}[] = [
  { key: "衣", label: "衣", icon: <Shirt className="h-5 w-5" /> },
  { key: "食", label: "食", icon: <UtensilsCrossed className="h-5 w-5" /> },
  { key: "住", label: "住", icon: <Home className="h-5 w-5" /> },
  { key: "行", label: "行", icon: <Bike className="h-5 w-5" /> },
  { key: "医", label: "医", icon: <Cross className="h-5 w-5" /> },
];

type Props = {
  category: Category;
  base: BaseCategory;
  exploreId: string;
  incomeTagId: string;
  onChange: (value: {
    base?: BaseCategory;
    exploreId?: string;
    incomeTagId?: string;
  }) => void;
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
  const timerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <div className="relative select-none">
      <button
        type="button"
        className={cn(
          "w-full rounded-xl border px-2 py-2 text-xs",
          selected
            ? "border-primary bg-primary-soft text-primary-deep"
            : "border-border bg-card text-foreground",
        )}
        onPointerDown={() => {
          longPressedRef.current = false;
          clearTimer();
          timerRef.current = window.setTimeout(() => {
            longPressedRef.current = true;
            onDeleteRequest();
          }, LONG_PRESS_MS);
        }}
        onPointerUp={clearTimer}
        onPointerLeave={clearTimer}
        onPointerCancel={clearTimer}
        onContextMenu={(e) => {
          e.preventDefault();
          onDeleteRequest();
        }}
        onClick={() => {
          if (longPressedRef.current) return;
          onSelect();
        }}
      >
        {tag.text}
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
  incomeTagId,
  onChange,
}) => {
  const {
    exploreTags,
    incomeTags,
    allRecords,
    createExploreTag,
    createIncomeTag,
    deleteExploreTag,
    findExploreTag,
  } = useContext(Context);
  const [activeParent, setActiveParent] = useState<ExpenseTagParent | null>(
    base || null,
  );
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ExploreTag | null>(null);

  useEffect(() => {
    if (base) {
      setActiveParent(base);
      return;
    }
    if (exploreId) {
      setActiveParent(findExploreTag(exploreId)?.parent || "探索");
      return;
    }
  }, [base, exploreId, findExploreTag]);

  const parentTags = useMemo(
    () =>
      activeParent ? exploreTags.filter((t) => t.parent === activeParent) : [],
    [exploreTags, activeParent],
  );

  const linkedCount = useMemo(() => {
    if (!pendingDelete) return 0;
    return allRecords.filter((r) => r.exploreId === pendingDelete.id).length;
  }, [allRecords, pendingDelete]);

  const requestDelete = (tag: ExploreTag) => {
    setPendingDelete(tag);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    deleteExploreTag(id);
    if (exploreId === id) {
      onChange({ exploreId: "" });
    }
    setPendingDelete(null);
  };

  if (category === "+") {
    return (
      <div className="mb-1 mt-1 space-y-3 pt-1 select-none">
        <div className="grid grid-cols-4 gap-2">
          {incomeTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              className={cn(
                "flex h-16 flex-col items-center justify-center rounded-xl border text-xs",
                incomeTagId === tag.id
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-[#f7f4ec] text-muted",
              )}
              onClick={() =>
                onChange({ incomeTagId: tag.id, base: "", exploreId: "" })
              }
            >
              {tag.text}
            </button>
          ))}
          <button
            type="button"
            className="flex h-16 flex-col items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted"
            onClick={() => setAddOpen(true)}
          >
            <Plus className="mb-1 h-4 w-4" />
            添加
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
                onChange({ incomeTagId: tag.id, base: "", exploreId: "" });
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

  const selectBase = (key: Exclude<BaseCategory, "">) => {
    const nextBase = base === key && activeParent === key ? "" : key;
    if (!nextBase) {
      setActiveParent(null);
      onChange({ base: "", exploreId: "", incomeTagId: "" });
      return;
    }
    setActiveParent(nextBase);
    const keepExplore =
      exploreId && findExploreTag(exploreId)?.parent === nextBase
        ? exploreId
        : "";
    onChange({ base: nextBase, exploreId: keepExplore, incomeTagId: "" });
  };

  const selectExploreBucket = () => {
    if (activeParent === "探索" && !base) {
      setActiveParent(null);
      onChange({ exploreId: "", incomeTagId: "" });
      return;
    }
    setActiveParent("探索");
    onChange({ base: "", incomeTagId: "" });
  };

  const selectSubTag = (tag: ExploreTag) => {
    if (tag.parent === "探索") {
      onChange({
        base: "",
        exploreId: exploreId === tag.id ? "" : tag.id,
        incomeTagId: "",
      });
      setActiveParent("探索");
      return;
    }
    onChange({
      base: tag.parent,
      exploreId: exploreId === tag.id ? "" : tag.id,
      incomeTagId: "",
    });
    setActiveParent(tag.parent);
  };

  return (
    <div className="mb-1 mt-1 space-y-3 pb-1 pt-1 select-none">
      <div className="grid grid-cols-3 gap-2">
        {baseMeta.map((item) => (
          <button
            key={item.key}
            type="button"
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs",
              base === item.key || activeParent === item.key
                ? "border-primary bg-primary text-white"
                : "border-border bg-[#f7f4ec] text-muted",
            )}
            onClick={() => selectBase(item.key)}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={cn(
            "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs",
            activeParent === "探索"
              ? "border-primary bg-primary text-white"
              : "border-border bg-[#f7f4ec] text-muted",
          )}
          onClick={selectExploreBucket}
        >
          <Sparkles className="h-5 w-5" />
          探索
        </button>
      </div>

      {activeParent ? (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="mb-2 text-xs text-muted">
            {activeParent === "探索"
              ? "选择探索子标签"
              : `选择「${activeParent}」的子标签（可选）`}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {parentTags.map((tag) => (
              <SubTagChip
                key={tag.id}
                tag={tag}
                selected={exploreId === tag.id}
                onSelect={() => selectSubTag(tag)}
                onDeleteRequest={() => requestDelete(tag)}
              />
            ))}
            <button
              type="button"
              className="rounded-xl border border-dashed border-border px-2 py-2 text-xs text-muted"
              onClick={() => setAddOpen(true)}
            >
              + 添加
            </button>
          </div>
        </div>
      ) : null}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              新增{activeParent === "探索" ? "探索" : activeParent || ""}子标签
            </DialogTitle>
          </DialogHeader>
          <Input
            value={newName}
            maxLength={8}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Button
            className="mt-3 w-full"
            disabled={!newName.trim() || !activeParent}
            onClick={() => {
              if (!activeParent) return;
              const tag = createExploreTag(newName.trim(), activeParent);
              selectSubTag(tag);
              setNewName("");
              setAddOpen(false);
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
