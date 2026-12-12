import React, { FC } from "react";
import styled from "styled-components";
import { CSSTransition } from "react-transition-group";
import "style/animation.scss";
import PortalComponent from "component/PopUp/PortalComponent";

const LocalWrapper = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.5);
  width: 100%;
  max-width: 500px;
  height: 100%;
  z-index: 8;
`;

const ModalWrapper = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  width: 100%;
  z-index: 100;
`;

type Props = {
  onClick?: () => void;
  className?: string;
  show?: boolean;
  children?: React.ReactNode;
  /**
   * modal：portal 全屏（删除确认，盖住底栏）
   * local：相对页面 absolute（记账抽屉背景，不挡抽屉面板）
   */
  mode?: "modal" | "local";
};

const Cover: FC<Props> = ({
  className,
  children,
  show,
  onClick,
  mode = "modal",
}) => {
  const Wrapper = mode === "local" ? LocalWrapper : ModalWrapper;
  const node = (
    <CSSTransition
      classNames="fade"
      timeout={250}
      unmountOnExit={true}
      in={show}
    >
      <Wrapper className={className} onClick={onClick}>
        {children}
      </Wrapper>
    </CSSTransition>
  );

  if (mode === "local") return node;
  return <PortalComponent>{node}</PortalComponent>;
};

export default Cover;
