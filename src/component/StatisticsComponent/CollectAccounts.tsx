import React, {FC, useEffect, useState} from 'react';
import styled from 'styled-components';
import theme from '../../theme';
import PopUpMonthBox, {PeriodValue} from 'component/PopUp/PopUpMonthBox';
import monetaryUnit from 'lib/monetaryUnitFormat';

const Wrapper = styled.section`
  min-height: 220px;
  background: #fff;
  padding: 26px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  > button {
    padding: 8px 14px;
    background: #f7f4ec;
    border: none;
    border-radius: 999px;
    color: ${theme.themeColor};
    font-weight: 500;
  }
  .outgoings {
    color: #7e7e7e;
  }
`;
const Income = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  color: ${theme.themeColor};
  > p:last-child {
    min-width: 98px;
    margin-top: 16px;
    font-size: 36px;
  }
`;

type Props = {
  value: {'+': number; '-': number};
  onChange: (period: PeriodValue) => void;
  period: PeriodValue;
};

function labelOf(period: PeriodValue) {
  if (period.mode === 'month') return period.date.format('YYYY年MM月');
  if (period.mode === 'year') return `${period.year}年全年`;
  return '全部时间';
}

const CollectAccounts: FC<Props> = ({value, onChange, period}) => {
  const [visible, setVisible] = useState(false);
  const [label, setLabel] = useState(labelOf(period));

  useEffect(() => {
    setLabel(labelOf(period));
  }, [period]);

  return (
    <>
      <Wrapper>
        <button type="button" onClick={() => setVisible(true)}>
          {label}
        </button>
        <Income>
          <p>共支出</p>
          <p>￥{monetaryUnit(parseFloat(value['-'].toFixed(2)), false)}</p>
        </Income>
        <p className={'outgoings'}>共收入￥{monetaryUnit(value['+'], false)}</p>
      </Wrapper>
      <PopUpMonthBox
        show={visible}
        close={() => setVisible(false)}
        value={period}
        onChange={(next) => {
          setVisible(false);
          setLabel(labelOf(next));
          onChange(next);
        }}
      />
    </>
  );
};

export default CollectAccounts;
