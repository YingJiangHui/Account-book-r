import styled from "styled-components";
import React, { FC, memo } from "react";
import Header from "component/common/Header";
import Nav from "component/common/Nav";

const Wrapper = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
`;
const Main = styled.main`
  flex-grow: 1;
  min-height: 0;
  overflow: auto;
`;

/**
 * 主滚动发生在 main。底部 Tab 由 KeepAliveTabs 保活不卸载，
 * 因此切到其他 Tab 再回来时 scrollTop 会自然保留。
 */
const Layout: FC<{ children?: React.ReactNode }> = memo((props) => {
  return (
    <Wrapper>
      <Header showBackBtn={true} />
      <Main>{props.children}</Main>
      <Nav />
    </Wrapper>
  );
});

export default Layout;
