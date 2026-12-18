import React from 'react';
import {NavLink} from 'react-router-dom';
import styled from 'styled-components';
import {BarChart3, List, Sparkles, UserRound} from 'components/icons';
import theme from 'theme';

const NavStyle = styled.nav`
  background: #fff;
  border-top: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.06);
  height: 68px;
  font-size: 14px;
  > ul {
    height: inherit;
    display: flex;
    justify-content: center;
    > li {
      height: inherit;
      text-align: center;
      flex: 1;
      > a {
        display: flex;
        flex-direction: column;
        height: inherit;
        justify-content: center;
        align-items: center;
        color: #8a8174;
        > span {
          margin-top: 6px;
          display: inline-block;
        }
        &.selected {
          color: ${theme.themeColor};
        }
      }
    }
  }
`;

const Nav = () => {
  return (
    <NavStyle>
      <ul>
        <li>
          <NavLink to="/detail" activeClassName="selected">
            <List className="h-5 w-5" />
            <span>明细</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/statistics" activeClassName="selected">
            <BarChart3 className="h-5 w-5" />
            <span>统计</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/ai" activeClassName="selected">
            <Sparkles className="h-5 w-5" />
            <span>AI</span>
          </NavLink>
        </li>
        <li>
          <NavLink to="/mine" activeClassName="selected">
            <UserRound className="h-5 w-5" />
            <span>我的</span>
          </NavLink>
        </li>
      </ul>
    </NavStyle>
  );
};

export default Nav;
