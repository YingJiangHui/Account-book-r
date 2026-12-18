import React, { FC } from "react";
import styled from "styled-components";
import theme from "theme";
import { ChevronLeft } from "components/icons";
import { useHistory, useLocation } from "react-router";
import LedgerSwitcher from "component/LedgerSwitcher";

const HeaderStyle = styled.header`
  min-height: 52px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: ${theme.themeColor};
  color: ${theme.defaultFontColor};
  font-weight: 500;
  font-size: 17px;
  position: relative;
  padding: 0 12px;
`;

type Props = {
  showBackBtn?: boolean;
};

const Header: FC<Props> = ({ showBackBtn }) => {
  const history = useHistory();
  const location = useLocation();
  const isDetailRoot = location.pathname === "/detail";
  const isStats = location.pathname === "/statistics";
  const isMine = location.pathname === "/mine";
  const isAi = location.pathname === "/ai";
  const showSwitcher = isDetailRoot || isStats || isMine || isAi;

  return (
    <HeaderStyle>
      {showBackBtn && !showSwitcher ? (
        <button
          type="button"
          aria-label="返回"
          className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border-0 bg-transparent p-0 text-white shadow-none hover:bg-transparent"
          onClick={() => history.goBack()}
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
        </button>
      ) : null}
      {showSwitcher ? (
        <LedgerSwitcher />
      ) : (
        <span style={{ fontWeight: 600 }}>账簿</span>
      )}
    </HeaderStyle>
  );
};

export default Header;
