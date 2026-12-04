import styled from "styled-components";
import { FC, memo, useEffect, useRef } from "react";
import React from "react";

const Wrapper = styled.section`
  margin-top: 20px;
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.1);
  padding-bottom: 12px;
  span {
    font-size: 24px;
    font-weight: bold;
    margin-right: 10px;
    font-weight: bold;
  }
  .output {
    font-weight: bold;
    font-size: 48px;
    line-height: 1.1;
  }
`;

type Props = {
  defaultValue?: string;
  value: string;
  onChange: (value: number) => void;
  onSubmit: () => void;
};

const Output: FC<Props> = memo((props) => {
  const { defaultValue, value, onChange, onSubmit } = props;
  const [output, setOutput] = React.useState(
    defaultValue != null ? defaultValue : "0",
  );
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmit);
  onChangeRef.current = onChange;
  onSubmitRef.current = onSubmit;

  useEffect(() => {
    if (!value) return;
    switch (value) {
      case "0":
      case "1":
      case "2":
      case "3":
      case "4":
      case "5":
      case "6":
      case "7":
      case "8":
      case "9": {
        setOutput((prev) => {
          const num = prev.split(".");
          //不超过百万 小数点不过两位判断条件
          if (
            (num[0].length === 6 && prev.indexOf(".") === -1) ||
            (num[1] && num[1].length === 2)
          ) {
            return prev;
          }
          if (prev === "0") {
            return value;
          }
          return prev + value;
        });
        break;
      }
      case ".":
        setOutput((prev) => (prev.indexOf(".") === -1 ? prev + value : prev));
        break;
      case "removeOnly":
        setOutput((prev) => prev.slice(0, -1) || "0");
        break;
      case "clear":
        setOutput("0");
        break;
      case "确定":
        setOutput((prev) => {
          if (prev !== "0") {
            onSubmitRef.current();
          }
          return prev;
        });
        break;
      default:
        break;
    }
  }, [value]);

  useEffect(() => {
    const next = parseFloat(output);
    if (!Number.isNaN(next)) {
      onChangeRef.current(next);
    }
  }, [output]);

  return (
    <Wrapper>
      <span>￥</span>
      <div className="output">{output}</div>
    </Wrapper>
  );
});
export default Output;
