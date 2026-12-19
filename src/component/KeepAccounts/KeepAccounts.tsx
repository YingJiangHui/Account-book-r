import React, {
  FC,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import "style/index.scss";
import Close from "component/KeepAccounts/components/Close";
import Pad from "component/KeepAccounts/components/Pad";
import Output from "component/KeepAccounts/components/Output";
import CategoryPicker from "component/KeepAccounts/components/CategoryPicker";
import PopUpInput from "component/PopUp/PopUpInput";
import SelectInfo from "component/KeepAccounts/components/SelectInfo";
import VoucherShelf from "component/KeepAccounts/components/VoucherShelf";
import PopUp from "component/PopUp/popUpBoxComponent/popUpRootComponent/PopUp";
import PortalComponent from "component/PopUp/PortalComponent";
import styled from "styled-components";
import Context from "contexts/context";
import { BaseCategory, normalizeVoucherIds } from "lib/types";
import { moneyRound } from "lib/money";

const ScrollPanel = styled.div`
  /* 高度上限由外层 PopUp Container 像素锁定，此处只负责内部滚动 */
  flex: 1 1 auto;
  min-height: 0;
  max-height: 100%;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 16px 20px 0;
`;

const NoteVoucherRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  margin-bottom: 12px;
  padding-top: 8px;
  overflow: visible;
`;

export type KeepAccountsMode = "create" | "edit" | "draft";

type Props = {
  id?: string;
  defaultRecord?: RecordItem;
  isVisible: (value: boolean) => void;
  ensure: (record: RecordItem, id?: string) => void;
  show: boolean;
  /** create 新增入账；edit 改已有账单；draft 只回写草稿不落账 */
  mode?: KeepAccountsMode;
};

const emptyRecord: RecordItem = {
  id: "",
  category: "-",
  base: "衣",
  exploreId: "",
  overlayExploreId: "",
  incomeTagId: "",
  amount: 0,
  note: "",
  createAt: "",
  ledgerId: "",
  voucherIds: [],
};

const KeepAccounts: FC<Props> = memo((props) => {
  const { incomeTags, currentLedgerId, mainTags } = useContext(Context);
  const defaultBase = useMemo(() => mainTags[0]?.id || "", [mainTags]);
  const { show, ensure, isVisible, defaultRecord, id, mode } = props;
  const resolvedMode: KeepAccountsMode =
    mode || (id ? "edit" : defaultRecord ? "draft" : "create");
  const [visibleRemark, setVisibleRemark] = useState(false);
  const [record, setRecord] = useState<RecordItem>(emptyRecord);
  const [visibleThis, setVisibleThis] = useState(false);
  const [output, setOutput] = useState<string>("");
  const [amountSeed, setAmountSeed] = useState("0");
  const [panelKey, setPanelKey] = useState(0);

  const onChange = useCallback((value: Partial<RecordItem>) => {
    setRecord((prev) => ({
      ...prev,
      ...value,
    }));
  }, []);

  const onSubmit = () => {
    if (record.category === "-") {
      if (!record.base && !record.exploreId && !record.overlayExploreId) {
        window.alert("请选择主标签（衣食住行可与探索/其他同选）");
        return;
      }
    } else if (!record.incomeTagId) {
      window.alert("请选择收入类型");
      return;
    }

    const payload: RecordItem = {
      ...record,
      ledgerId: record.ledgerId || currentLedgerId,
      base: record.category === "-" ? record.base : "",
      exploreId: record.category === "-" ? record.exploreId : "",
      overlayExploreId:
        record.category === "-" ? record.overlayExploreId || "" : "",
      incomeTagId: record.category === "+" ? record.incomeTagId : "",
      voucherIds: normalizeVoucherIds(record.voucherIds),
      amount: moneyRound(record.amount),
    };

    if (resolvedMode === "edit") {
      ensure(payload, id);
    } else if (resolvedMode === "draft") {
      ensure(payload);
    } else {
      ensure(payload);
      setOutput("clear");
      setRecord({
        ...emptyRecord,
        base: defaultBase,
        incomeTagId: incomeTags[0]?.id || "",
        ledgerId: currentLedgerId,
      });
    }
    isVisible(false);
  };

  useEffect(() => {
    setVisibleThis(show);
  }, [show]);

  useEffect(() => {
    if (!show) return;
    setOutput("");
    if (defaultRecord) {
      setRecord({
        ...defaultRecord,
        voucherIds: defaultRecord.voucherIds || [],
      });
      setAmountSeed(String(defaultRecord.amount));
    } else {
      setRecord({
        ...emptyRecord,
        base: defaultBase,
        incomeTagId: incomeTags[0]?.id || "",
        ledgerId: currentLedgerId,
        voucherIds: [],
      });
      setAmountSeed("0");
    }
    setPanelKey((key) => key + 1);
    // 仅在打开记账面板时初始化；备注弹层不再关闭本面板，避免金额/备注被清掉
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  return (
    <PortalComponent>
      <div
        className={`fixed inset-0 z-[70] mx-auto max-w-[500px] ${
          visibleThis || visibleRemark ? "" : "pointer-events-none"
        }`}
      >
        <div className="relative h-full">
          <PopUp
            show={visibleThis}
            isVisible={(value: boolean) => {
              isVisible(value);
            }}
          >
            <ScrollPanel>
              <Close onClick={() => isVisible(false)} />
              <SelectInfo
                category={record.category}
                defaultDate={record.createAt}
                onChangeCategory={(value: Category) => {
                  if (value === "+") {
                    onChange({
                      category: value,
                      base: "",
                      exploreId: "",
                      overlayExploreId: "",
                      incomeTagId: incomeTags[0]?.id || "",
                    });
                  } else {
                    onChange({
                      category: value,
                      base: defaultBase,
                      exploreId: "",
                      overlayExploreId: "",
                      incomeTagId: "",
                    });
                  }
                }}
                onChangeDate={(value: string) => {
                  onChange({ createAt: value });
                }}
              />
              <Output
                key={panelKey}
                defaultValue={amountSeed}
                onSubmit={onSubmit}
                onChange={(value: number) => {
                  setOutput("");
                  onChange({ amount: value });
                }}
                value={output}
              />
              <CategoryPicker
                category={record.category}
                base={record.base}
                exploreId={record.exploreId}
                overlayExploreId={record.overlayExploreId || ""}
                incomeTagId={record.incomeTagId}
                onChange={(value) =>
                  onChange({
                    base:
                      (value.base as BaseCategory | undefined) ?? record.base,
                    exploreId: value.exploreId ?? record.exploreId,
                    overlayExploreId:
                      value.overlayExploreId ?? record.overlayExploreId,
                    incomeTagId: value.incomeTagId ?? record.incomeTagId,
                  })
                }
              />

              <NoteVoucherRow>
                <button
                  type="button"
                  className="flex h-14 min-w-0 flex-1 items-center rounded-xl bg-[#f7f4ec] px-3 py-2 text-left text-sm leading-snug text-[#6b7280]"
                  onClick={() => setVisibleRemark(true)}
                >
                  <span className="line-clamp-2">
                    {record.note ? record.note : <span>添加备注</span>}
                  </span>
                </button>
                <VoucherShelf
                  className="shrink-0"
                  value={record.voucherIds || []}
                  unlinkOnRemove={resolvedMode !== "draft"}
                  onChange={(voucherIds) => onChange({ voucherIds })}
                />
              </NoteVoucherRow>

              <Pad
                value={record.amount}
                className={record.category === "+" ? "special" : "base"}
                category={record.category}
                onChange={(value: string) => setOutput(value)}
              />
            </ScrollPanel>
          </PopUp>

          <PopUpInput
            isVisible={(value: boolean) => {
              setVisibleRemark(value);
            }}
            close={() => {
              setVisibleRemark(false);
            }}
            show={visibleRemark}
            placeholder="请输入备注内容"
            title="请添加备注"
            maxLen={30}
            onChange={(value) => onChange({ note: value })}
            value={record.note}
          />
        </div>
      </div>
    </PortalComponent>
  );
});

export default KeepAccounts;
