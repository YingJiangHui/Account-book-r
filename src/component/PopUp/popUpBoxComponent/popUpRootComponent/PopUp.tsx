import styled from "styled-components";
import React, { FC, useEffect, useState } from "react";
import { CSSTransition } from "react-transition-group";
import "../../../../style/animation.scss";
import cn from "classnames";
import Cover from "component/PopUp/popUpBoxComponent/popUpRootComponent/Cover";

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;
const Container = styled.div<{ $fullHeight?: boolean }>`
  width: 100%;
  max-width: 500px;
  background: #fff;
  border-radius: 12px 12px 0 0;
  z-index: 8;
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  ${(p) =>
    p.$fullHeight
      ? `
    top: 0;
    height: 100%;
    max-height: 100vh;
    max-height: 100dvh;
  `
      : `
    max-height: min(92vh, 760px);
  `}
`;
type Props = {
  show: boolean;
  isVisible: (isVisible: boolean) => void;
  style?: {};
  className?: string;
  children?: React.ReactNode;
  /** 记账等长内容：优先占满屏，内容再溢出滚动 */
  fullHeight?: boolean;
};

const PopUp: FC<Props> = ({
  show,
  children,
  style,
  className,
  isVisible,
  fullHeight,
}) => {
  const [visible, setVisible] = useState(false);
  let startY = 0;
  useEffect(() => {
    setVisible(show);
  }, [show]);
  const touchStart = (e: React.TouchEvent) => {
    startY = e.targetTouches[0].clientY;
  };
  const touchEnd = (e: React.TouchEvent) => {
    const endY = e.changedTouches[0].clientY;
    if (endY - startY > 100) {
      isVisible && isVisible(false);
    }
  };
  return (
    <div
      onTouchStart={(e: React.TouchEvent) => {
        touchStart(e);
      }}
      onTouchEnd={(e: React.TouchEvent) => {
        touchEnd(e);
      }}
    >
      <Cover
        show={visible}
        onClick={() => {
          isVisible && isVisible(false);
        }}
      />
      <CSSTransition
        classNames="popUp"
        className={cn("popUp", fullHeight && "popUp--full")}
        timeout={250}
        unmountOnExit={true}
        in={visible}
      >
        <Wrapper>
          <Container
            className={cn(className)}
            style={style}
            $fullHeight={fullHeight}
          >
            {children}
          </Container>
        </Wrapper>
      </CSSTransition>
    </div>
  );
};

export default PopUp;
