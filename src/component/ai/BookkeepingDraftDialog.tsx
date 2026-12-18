import React, { FC } from "react";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "components/ui/dialog";
import BookkeepingDraftWorkbench, {
  BookkeepingDraftWorkbenchProps,
} from "./BookkeepingDraftWorkbench";

type Props = BookkeepingDraftWorkbenchProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
};

/** Dialog 宿主：与页面主文档流共用同一套 Workbench */
const BookkeepingDraftDialog: FC<Props> = ({
  open,
  onOpenChange,
  title = "确认记账",
  ...workbench
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-[min(96vw,520px)] overflow-auto p-4">
        <DialogCloseButton onClick={() => onOpenChange(false)} />
        <DialogHeader className="mb-2 pr-8">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <BookkeepingDraftWorkbench {...workbench} />
      </DialogContent>
    </Dialog>
  );
};

export default BookkeepingDraftDialog;
