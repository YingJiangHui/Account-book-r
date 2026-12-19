import React, { FC, useContext, useEffect, useState } from "react";
import dayjs from "dayjs";
import cn from "classnames";
import {
  Wrapper,
  Amount,
  Do,
  IconWrapper,
  Info,
  Main,
} from "component/Records/style";
import { NavLink } from "react-router-dom";
import monetaryUnit from "../../lib/monetaryUnitFormat";
import Context from "contexts/context";
import { ImageIcon, Wallet } from "components/icons";
import MainTagIcon from "lib/mainTagIcon";
import SwipeToDelete from "component/common/SwipeToDelete";

type Props = {
  onRemove: (id: string) => void;
  records: RecordItem[];
};

const Records: FC<Props> = (props) => {
  const { recordLabel, categoryRecords, getAmount, findExploreTag } =
    useContext(Context);

  const iconOf = (record: RecordItem) => {
    if (record.category === "+") return <Wallet className="h-5 w-5" />;
    // 仅有探索/其他叠加、无衣食住行 base 时，用叠加父级图标
    let iconId = record.base;
    if (!iconId && record.overlayExploreId) {
      iconId = findExploreTag(record.overlayExploreId)?.parent || "";
    }
    if (!iconId && record.exploreId) {
      iconId = findExploreTag(record.exploreId)?.parent || "";
    }
    return <MainTagIcon id={iconId} />;
  };
  const [amount, setAmount] = useState<{ "+": number; "-": number }>({
    "+": 0,
    "-": 0,
  });
  const { onRemove, records } = props;

  useEffect(() => {
    const obj = categoryRecords(records);
    setAmount({ "+": getAmount(obj["+"]), "-": getAmount(obj["-"]) });
  }, [records, getAmount, categoryRecords]);

  const recently = (date: string) => {
    const day = ["今天", "昨天", "前天"];
    const now = dayjs(new Date());
    for (let i = 0; i < 3; i++) {
      if (dayjs(date).isSame(now.subtract(i, "day"), "day")) {
        return day[i];
      }
    }
  };

  return (
    <Wrapper>
      <header>
        <div className="date">
          {dayjs(records[0].createAt).format("MM月DD日")}{" "}
          {recently(records[0].createAt)}
        </div>
        <ol>
          <li>
            <span>支</span> {monetaryUnit(amount["-"], true)}
          </li>
          <li>
            <span>收</span> {monetaryUnit(amount["+"], true)}
          </li>
        </ol>
      </header>
      <Main>
        <ol>
          {records.map((record) => (
            <NavLink key={record.id} to={"/detail/record/" + record.id}>
              <li>
                <SwipeToDelete
                  className="w-full"
                  contentClassName="flex w-full items-center bg-white"
                  deleteAriaLabel="删除账单"
                  onDelete={() => onRemove(record.id)}
                >
                  <IconWrapper>
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-full",
                        record.category === "+"
                          ? "bg-primary-soft text-primary-deep"
                          : "bg-primary text-white",
                      )}
                    >
                      {iconOf(record)}
                    </div>
                  </IconWrapper>
                  <Info className="info">
                    <Do>
                      <li>{recordLabel(record)}</li>
                      <li className="done flex items-center gap-1">
                        <span>
                          {dayjs(record.createAt).format("HH:mm")}
                          {record.note ? ` | ${record.note}` : ""}
                        </span>
                        {record.voucherIds && record.voucherIds.length > 0 ? (
                          <ImageIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                        ) : null}
                      </li>
                    </Do>
                    <Amount>
                      {(record.category === "+" ? "+" : "-") +
                        monetaryUnit(record.amount, true)}
                    </Amount>
                  </Info>
                </SwipeToDelete>
              </li>
            </NavLink>
          ))}
        </ol>
      </Main>
    </Wrapper>
  );
};

export default Records;
