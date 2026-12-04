import {FC, memo} from 'react';
import React from 'react';
import {cn} from 'lib/utils';

type Props = {
  onClick: () => void;
  children?: React.ReactNode;
};

const OpenNotePanel: FC<Props> = memo((props) => {
  return (
    <section className="mt-5 mb-3">
      <button
        type="button"
        onClick={props.onClick}
        className={cn(
          'flex w-full items-center rounded-xl bg-[#f7f4ec] px-3 py-3 text-left text-sm text-[#6b7280]'
        )}
      >
        {props.children}
      </button>
    </section>
  );
});

export default OpenNotePanel;
