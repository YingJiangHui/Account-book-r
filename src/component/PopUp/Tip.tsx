import { FC, memo, useEffect, useRef, useState } from "react";
import { CSSTransition } from "react-transition-group";
import React from "react";
type Props = {
  inProp: boolean;
  onChange: (value: boolean) => void;
  children?: React.ReactNode;
};

const Tip: FC<Props> = memo(({ inProp, onChange, children }) => {
  const [visible, setVisible] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    setVisible(inProp);
    let timer: number;
    if (inProp) timer = setTimeout(() => onChangeRef.current(false), 3000);
    return () => {
      clearTimeout(timer);
    };
  }, [inProp]);
  return (
    <div>
      <CSSTransition
        unmountOnExit={true}
        classNames={"fade"}
        className={"fade"}
        in={visible}
        timeout={250}
      >
        {children}
      </CSSTransition>
    </div>
  );
});
export default Tip;
