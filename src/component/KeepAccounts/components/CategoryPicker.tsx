import React, { FC, useContext, useState } from "react";
import {
  Bike,
  Home,
  Plus,
  Shirt,
  Sparkles,
  UtensilsCrossed,
} from "components/icons";
import Context from "contexts/context";
import { BaseCategory } from "lib/types";
import { cn } from "lib/utils";
import { Button } from "components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "components/ui/dialog";
import { Input } from "components/ui/input";

const baseMeta: {
  key: Exclude<BaseCategory, "">;
  label: string;
  icon: React.ReactNode;
}[] = [
  { key: "衣", label: "衣", icon: <Shirt className="h-5 w-5" /> },
  { key: "食", label: "食", icon: <UtensilsCrossed className="h-5 w-5" /> },
  { key: "住", label: "住", icon: <Home className="h-5 w-5" /> },
  { key: "行", label: "行", icon: <Bike className="h-5 w-5" /> },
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

const CategoryPicker: FC<Props> = ({
  category,
  base,
  exploreId,
  incomeTagId,
  onChange,
}) => {
  const { exploreTags, incomeTags, createExploreTag, createIncomeTag } =
    useContext(Context);
  const [exploreOpen, setExploreOpen] = useState(Boolean(exploreId));
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");

  if (category === "+") {
    return (
      <div className="mb-1 mt-1 space-y-3 pt-1">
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

  return (
    <div className="mb-1 mt-1 space-y-3 pb-1 pt-1">
      <div className="grid grid-cols-5 gap-2">
        {baseMeta.map((item) => (
          <button
            key={item.key}
            type="button"
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs",
              base === item.key
                ? "border-primary bg-primary text-white"
                : "border-border bg-[#f7f4ec] text-muted",
            )}
            onClick={() =>
              onChange({
                base: base === item.key ? "" : item.key,
                incomeTagId: "",
              })
            }
          >
            {item.icon}
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className={cn(
            "flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs",
            exploreOpen || exploreId
              ? "border-primary bg-primary text-white"
              : "border-border bg-[#f7f4ec] text-muted",
          )}
          onClick={() => {
            if (exploreOpen || exploreId) {
              setExploreOpen(false);
              onChange({ exploreId: "" });
            } else {
              setExploreOpen(true);
            }
          }}
        >
          <Sparkles className="h-5 w-5" />
          探索
        </button>
      </div>

      {(exploreOpen || exploreId) && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="mb-2 text-xs text-muted">选择探索子标签</div>
          <div className="grid grid-cols-3 gap-2">
            {exploreTags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className={cn(
                  "rounded-xl border px-2 py-2 text-xs",
                  exploreId === tag.id
                    ? "border-primary bg-primary-soft text-primary-deep"
                    : "border-border",
                )}
                onClick={() => onChange({ exploreId: tag.id, incomeTagId: "" })}
              >
                {tag.text}
              </button>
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
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增探索子标签</DialogTitle>
          </DialogHeader>
          <Input
            value={newName}
            maxLength={8}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Button
            className="mt-3 w-full"
            disabled={!newName.trim()}
            onClick={() => {
              const tag = createExploreTag(newName.trim());
              setExploreOpen(true);
              onChange({ exploreId: tag.id, incomeTagId: "" });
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
};

export default CategoryPicker;
