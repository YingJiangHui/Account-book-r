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
  DelRecord,
} from "component/Records/style";
import { NavLink } from "react-router-dom";
import monetaryUnit from "../../lib/monetaryUnitFormat";
import Context from "contexts/context";
import { ImageIcon, Trash2, Wallet } from "components/icons";
import MainTagIcon from "lib/mainTagIcon";

type Props = {
  onRemove: (id: number) => void;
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

  let startValue = 0;
  let moveValue = 0;
  const touchStart = (e: React.TouchEvent) => {
    const dom = e.currentTarget as HTMLLIElement;
    dom.style.transition = "";
    const left = parseFloat(dom.style.left || "0");
    if (left !== 0) {
      startValue = e.targetTouches[0].clientX - left;
    } else {
      startValue = e.targetTouches[0].clientX;
    }
  };
  let stack: number[] = [];

  const touchEnd = (e: React.TouchEvent) => {
    const dom = e.currentTarget as HTMLLIElement;
    dom.style.transition = "left 0.2s";

    if (!(Math.abs(stack[stack.length - 2] - stack[stack.length - 1]) === 0)) {
      moveValue = stack[stack.length - 1] < stack[stack.length - 2] ? -75 : 0;
    } else {
      moveValue = dom.offsetLeft < -35 ? -75 : 0;
    }
    stack.length = 0;
    dom.style.left = `${moveValue}px`;
  };

  const touchMove = (e: React.TouchEvent) => {
    moveValue = e.targetTouches[0].clientX - startValue;
    const dom = e.currentTarget as HTMLLIElement;
    if (moveValue > 0) {
      moveValue = 0;
    }
    if (moveValue <= -75) {
      moveValue = -75;
    }

    if (
      stack.length < 2 ||
      !(stack[stack.length - 1] === stack[stack.length - 2])
    ) {
      stack = [stack[stack.length - 1]].concat([moveValue]);
    }
    dom.style.left = `${moveValue}px`;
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
              <li
                onTouchMove={(e: React.TouchEvent) => {
                  touchMove(e);
                }}
                onTouchStart={(e: React.TouchEvent) => touchStart(e)}
                onTouchEnd={(e: React.TouchEvent) => touchEnd(e)}
              >
                <DelRecord
                  onClick={(e: React.MouseEvent) => {
                    e.preventDefault();
                    onRemove(record.id);
                  }}
                >
                  <Trash2 className="h-5 w-5 text-white" />
                </DelRecord>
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
              </li>
            </NavLink>
          ))}
        </ol>
      </Main>
    </Wrapper>
  );
};

export default Records;
