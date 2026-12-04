import React, { FC, useEffect, useState } from "react";
import styled from "styled-components";
import theme from "../../../theme";
import cs from "classnames";
import monetaryUnit from "../../../lib/monetaryUnitFormat";

const Wrapper = styled.div`
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
`;
const ProgressBar = styled.div`
  flex-grow: 1;
  min-width: 0;
  margin-left: 2px;
  background: #e5e5e5;
  border-radius: 2.5px;
  height: 5px;
  > p {
    transition: 0.5s;
    width: 0%;
    border-radius: 2.5px;
    height: 100%;
    background: ${theme.themeColor};
    &.special {
      background: ${theme.special.themeColor};
    }
  }
`;
const Label = styled.div`
  display: flex;
  align-items: center;
  min-width: 110px;

  > span {
    font-size: 14px;
  }
  > .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    margin-right: 8px;
    &.base {
      background: ${theme.themeColor};
    }
    &.special {
      background: ${theme.special.themeColor};
    }
  }
`;
const Grow = styled.div`
  display: flex;
  align-items: center;
  flex-grow: 1;
`;
const Amount = styled.div`
  text-align: end;
  width: 82px;
`;
const Rate = styled.span`
  min-width: 68px;
  margin-right: 16px;
  flex-shrink: 0;
  font-size: 14px;
  text-align: right;
  color: ${theme.tingeFontColor};
`;

type Props = {
  index: string;
  value: number;
  totalAmount: { "+": number; "-": number };
  category: Category;
};

const TagItemChart: FC<Props> = ({ value, totalAmount, index, category }) => {
  const [rate, setRate] = useState("");

  useEffect(() => {
    const total = totalAmount[category] || 0;
    const next = total > 0 ? ((value / total) * 100).toFixed(2) + "%" : "0%";
    setRate(next);
  }, [totalAmount, value, category]);

  return (
    <Wrapper>
      <Label>
        <span className={cs("dot", category === "+" ? "special" : "base")} />
        <span>{index}</span>
      </Label>
      <Grow>
        <Rate>{rate}</Rate>
        <ProgressBar>
          <p
            className={cs(category === "+" ? "special" : "base")}
            style={{ width: rate }}
          />
        </ProgressBar>
      </Grow>
      <Amount>{monetaryUnit(value, true)}</Amount>
    </Wrapper>
  );
};

export default TagItemChart;
