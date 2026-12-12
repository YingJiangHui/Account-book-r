import styled from "styled-components";
import React, { FC, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CSSTransition } from "react-transition-group";
import "../../../../style/animation.scss";
import cn from "classnames";
import Cover from "component/PopUp/popUpBoxComponent/popUpRootComponent/Cover";

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
`;
const Container = styled.div<{ $maxHeightPx?: number }>`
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
  height: auto;
  /* 打开后用像素封顶，避免子 Dialog 触发视口变化时 svh/vh 重算导致高度跳动 */
  max-height: ${(p) =>
    p.$maxHeightPx ? `${p.$maxHeightPx}px` : "min(90vh, 90svh)"};
`;
type Props = {
  show: boolean;
  isVisible: (isVisible: boolean) => void;
  style?: {};
  className?: string;
  children?: React.ReactNode;
};

const PopUp: FC<Props> = ({ show, children, style, className, isVisible }) => {
  const [visible, setVisible] = useState(false);
  const [maxHeightPx, setMaxHeightPx] = useState<number | undefined>();
  // 必须用 ref：长按打开子弹会触发重渲染，普通变量 startY 会被重置为 0，
  // touchEnd 时 endY - 0 常 > 100，误判为下滑关闭记账抽屉
  const startYRef = useRef(0);
  useEffect(() => {
    setVisible(show);
  }, [show]);

  useLayoutEffect(() => {
    if (!visible) {
      setMaxHeightPx(undefined);
      return;
    }
    // 仅在抽屉打开瞬间锁定上限，后续视口变化不再改高度
    setMaxHeightPx(Math.round(window.innerHeight * 0.9));
  }, [visible]);

  const touchStart = (e: React.TouchEvent) => {
    startYRef.current = e.targetTouches[0].clientY;
  };
  const touchEnd = (e: React.TouchEvent) => {
    const endY = e.changedTouches[0].clientY;
    if (endY - startYRef.current > 100) {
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
        mode="local"
        show={visible}
        onClick={() => {
          isVisible && isVisible(false);
        }}
      />
      <CSSTransition
        classNames="popUp"
        className="popUp"
        timeout={250}
        unmountOnExit={true}
        in={visible}
      >
        <Wrapper>
          <Container
            className={cn(className)}
            style={style}
            $maxHeightPx={maxHeightPx}
          >
            {children}
          </Container>
        </Wrapper>
      </CSSTransition>
    </div>
  );
};

export default PopUp;
