import React, { FC, memo } from "react";
import ReactDOM from "react-dom";

type Props = { children?: React.ReactNode };

const PortalComponent: FC<Props> = memo(({ children }) => {
  const root = document.querySelector("body") as HTMLBodyElement;
  return ReactDOM.createPortal(children, root);
});

export default PortalComponent;
