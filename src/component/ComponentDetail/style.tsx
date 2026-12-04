import styled from 'styled-components';
import theme from '../../theme';

const Wrapper = styled.div`
  padding: 10px;
`;

const Header = styled.header`
  background: ${theme.themeColor};
  color: #fff;
  padding: 14px 16px 16px;
  font-size: 14px;

  > button {
    display: inline-flex;
    align-items: center;
    background: rgba(255, 255, 255, 0.15);
    color: #fff;
    padding: 6px 14px;
    border: none;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
  }

  > ol {
    margin-top: 14px;
    display: flex;
    align-items: baseline;
    flex-wrap: nowrap;
    gap: 20px;
    min-width: 0;

    > li {
      flex: 0 0 auto;
      white-space: nowrap;
      color: rgba(255, 255, 255, 0.85);
      line-height: 1.3;

      > input {
        border: none;
        fill: #fff;
        color: inherit;
        background: transparent;
        ::-webkit-calendar-picker-indicator {
          color: #fff;
        }
      }
    }
  }
`;

export {Wrapper, Header};
