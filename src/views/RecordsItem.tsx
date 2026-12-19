import React, { FC, memo, useContext, useEffect, useState } from "react";
import Layout from "../component/common/Layout";
import { useHistory, useParams } from "react-router-dom";
import dayjs from "dayjs";
import KeepAccounts from "component/KeepAccounts/KeepAccounts";
import Tooltip from "component/PopUp/Tooltip";
import {
  Amount,
  Control,
  Info,
  TagIcon,
  View,
  Wrapper,
} from "../component/ComponentRecordItem/style";
import AlertSelectBox from "../component/PopUp/alertSelectBox/AlertSelectBox";
import Context from "contexts/context";
import { Button } from "components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "components/ui/dialog";
import { themePresets } from "lib/themeTokens";
import { cn } from "lib/utils";
import VoucherShelf from "component/KeepAccounts/components/VoucherShelf";

const RecordsItem: FC = memo(() => {
  const { findRecord, deleteRecord, updateRecord, recordLabel, ledgers } =
    useContext(Context);
  const params = useParams<{ id: string }>();
  const id = String(params.id || "");
  const recordItem = findRecord(id);
  const [record, setRecord] = useState<RecordItem | undefined>(recordItem);
  const [visibleAlert, setVisibleAlert] = useState(false);
  const [visibleTip, setVisibleTip] = useState(false);
  const [visibleAccounts, setVisibleAccounts] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const history = useHistory();
  const [tipText, setTipText] = useState("");

  useEffect(() => {
    if (recordItem) {
      setRecord({ ...recordItem });
    }
  }, [recordItem]);

  if (!record) {
    return (
      <Layout>
        <div className="p-6 text-sm text-muted">记录不存在</div>
      </Layout>
    );
  }

  const ledger = ledgers.find((l) => l.id === record.ledgerId);

  return (
    <>
      <Layout>
        <Wrapper>
          <View>
            <TagIcon>
              <span className="rounded-full bg-primary-soft px-3 py-1 text-sm text-primary-deep">
                {recordLabel(record)}
              </span>
            </TagIcon>
            <Amount>
              {record.category === "+" ? "+" : "-"}
              {record.amount}
            </Amount>
            <Info>
              <li>
                <span>记录时间</span>
                {dayjs(record.createAt).format("YYYY年MM月DD日 HH:mm")}
              </li>
              <li>
                <span>所属账本</span>
                <button
                  type="button"
                  className="border-0 bg-transparent p-0 text-primary underline-offset-2 hover:underline"
                  onClick={() => setLedgerOpen(true)}
                >
                  {ledger?.name || "账簿"}
                </button>
              </li>
              <li>
                <span>备注</span>
                {record.note || "无"}
              </li>
              {record.voucherIds && record.voucherIds.length > 0 ? (
                <li className="!block">
                  <span className="mb-2 block">凭证</span>
                  <VoucherShelf
                    value={record.voucherIds}
                    onChange={() => undefined}
                    readOnly
                  />
                </li>
              ) : null}
            </Info>
          </View>
          <Control>
            <button type="button" onClick={() => setVisibleAlert(true)}>
              删除
            </button>
            <button type="button" onClick={() => setVisibleAccounts(true)}>
              编辑
            </button>
          </Control>
        </Wrapper>
      </Layout>
      <Tooltip
        onChange={(value: boolean) => setVisibleTip(value)}
        value={tipText}
        inProp={visibleTip}
      />

      <AlertSelectBox
        value="删除后无法恢复，是否删除"
        show={visibleAlert}
        ensure={() => {
          setTipText("删一笔");
          setVisibleTip(true);
          deleteRecord(id);
          setVisibleAlert(false);
          setTimeout(() => {
            history.goBack();
          }, 500);
        }}
        cancel={() => {
          setVisibleAlert(false);
        }}
      />

      <KeepAccounts
        mode="edit"
        id={id}
        defaultRecord={record}
        ensure={(next, nextId) => {
          if (nextId) updateRecord(nextId, next);
          setTipText("改一笔");
          setVisibleTip(true);
        }}
        isVisible={(value: boolean) => {
          setVisibleAccounts(value);
        }}
        show={visibleAccounts}
      />

      <Dialog open={ledgerOpen} onOpenChange={setLedgerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>移动到账本</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {ledgers
              .filter((l) => !l.archived || l.id === record.ledgerId)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left",
                    item.id === record.ledgerId
                      ? "border-primary bg-primary-soft"
                      : "border-border",
                  )}
                  onClick={() => {
                    updateRecord(id, { ledgerId: item.id });
                    setRecord({ ...record, ledgerId: item.id });
                    setLedgerOpen(false);
                  }}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: themePresets[item.themeKey].primary }}
                  />
                  {item.name}
                </button>
              ))}
          </div>
          <Button
            className="mt-3 w-full"
            variant="secondary"
            onClick={() => setLedgerOpen(false)}
          >
            关闭
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
});

export default RecordsItem;
