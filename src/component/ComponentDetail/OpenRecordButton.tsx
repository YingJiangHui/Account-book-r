import React, {memo} from 'react';
import styled from 'styled-components';
import theme from 'theme';
import {Plus} from 'components/icons';

const RecordButton = styled.div`
  box-shadow: 0 0 4px rgba(0, 0, 0, 0.2);
  position: absolute;
  right: 8%;
  bottom: 20%;
  background: ${theme.themeColor};
  border-radius: 50%;
  width: 56px;
  height: 56px;
  display: flex;
  justify-content: center;
  align-items: center;
  color: #fff;
`;

const OpenRecordButton = memo((props: {onClick: () => void}) => {
  return (
    <RecordButton onClick={props.onClick}>
      <Plus className="h-7 w-7" />
    </RecordButton>
  );
});

export default OpenRecordButton;
