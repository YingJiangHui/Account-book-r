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
import OpenNotePanel from "component/KeepAccounts/components/OpenNotePanel";
import VoucherPicker from "component/KeepAccounts/components/VoucherPicker";
import PopUp from "component/PopUp/popUpBoxComponent/popUpRootComponent/PopUp";
import styled from "styled-components";
import Context from "contexts/context";
import { BaseCategory } from "lib/types";

const Shell = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  flex: 1 1 auto;
`;

const HeaderBar = styled.div`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  padding: 12px 16px 4px;
  background: #fff;
`;

const ScrollBody = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 4px 16px 8px;
`;

const PadWrap = styled.div`
  flex: 0 0 auto;
`;

type Props = {
  id?: number;
  defaultRecord?: RecordItem;
  isVisible: (value: boolean) => void;
  ensure: (record: RecordItem, id?: number) => void;
  show: boolean;
};

const emptyRecord: RecordItem = {
  id: 0,
  category: "-",
  base: "衣",
  exploreId: "",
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
  const { show, ensure, isVisible, defaultRecord, id } = props;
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
      if (!record.base) {
        window.alert("请选择主标签");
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
      incomeTagId: record.category === "+" ? record.incomeTagId : "",
      voucherIds: record.voucherIds || [],
    };

    if (id) {
      ensure(payload, id);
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
    <>
      <PopUp
        fullHeight
        show={visibleThis}
        isVisible={(value: boolean) => {
          isVisible(value);
        }}
      >
        <Shell>
          <HeaderBar>
            <Close onClick={() => isVisible(false)} />
          </HeaderBar>
          <ScrollBody>
            <SelectInfo
              category={record.category}
              defaultDate={record.createAt}
              onChangeCategory={(value: Category) => {
                if (value === "+") {
                  onChange({
                    category: value,
                    base: "",
                    exploreId: "",
                    incomeTagId: incomeTags[0]?.id || "",
                  });
                } else {
                  onChange({
                    category: value,
                    base: defaultBase,
                    exploreId: "",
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
              incomeTagId={record.incomeTagId}
              onChange={(value) =>
                onChange({
                  base: (value.base as BaseCategory | undefined) ?? record.base,
                  exploreId: value.exploreId ?? record.exploreId,
                  incomeTagId: value.incomeTagId ?? record.incomeTagId,
                })
              }
            />

            <OpenNotePanel
              onClick={() => {
                setVisibleRemark(true);
              }}
            >
              {record.note ? (
                <>
                  <span>修改</span>：{record.note}
                </>
              ) : (
                <span>添加备注</span>
              )}
            </OpenNotePanel>
            <div className="pb-2 pt-1">
              <VoucherPicker
                value={record.voucherIds || []}
                onChange={(voucherIds) => onChange({ voucherIds })}
              />
            </div>
          </ScrollBody>

          <PadWrap>
            <Pad
              value={record.amount}
              className={record.category === "+" ? "special" : "base"}
              category={record.category}
              onChange={(value: string) => setOutput(value)}
            />
          </PadWrap>
        </Shell>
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
    </>
  );
});

export default KeepAccounts;
