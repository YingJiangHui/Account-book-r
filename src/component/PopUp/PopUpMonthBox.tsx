import React, {FC, memo, useEffect, useState} from 'react';
import dayjs, {Dayjs} from 'dayjs';
import {ChevronLeft, ChevronRight} from 'components/icons';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from 'components/ui/dialog';
import {Button} from 'components/ui/button';
import {Input} from 'components/ui/input';
import {cn} from 'lib/utils';

export type PeriodValue =
  | {mode: 'month'; date: Dayjs}
  | {mode: 'year'; year: number}
  | {mode: 'all'};

type Props = {
  onChange: (value: PeriodValue) => void;
  show: boolean;
  close: () => void;
  allowAll?: boolean;
  value?: PeriodValue;
};

function yearFrom(value: PeriodValue | undefined, fallback: number) {
  if (!value) return fallback;
  if (value.mode === 'month') return value.date.year();
  if (value.mode === 'year') return value.year;
  return fallback;
}

function selectionFrom(value: PeriodValue | undefined, fallbackMonth: number): number | string {
  if (!value) return fallbackMonth;
  if (value.mode === 'month') return value.date.month();
  if (value.mode === 'year') return 'year';
  return 'all';
}

const PopUpMonthBox: FC<Props> = memo((props) => {
  const {close, onChange, show, allowAll = true, value} = props;
  const now = dayjs();
  const [year, setYear] = useState(yearFrom(value, now.year()));
  const [selectedMonth, setSelectedMonth] = useState<number | string>(
    selectionFrom(value, now.month())
  );
  const [yearInput, setYearInput] = useState(String(yearFrom(value, now.year())));

  useEffect(() => {
    if (!show) return;
    const nextYear = yearFrom(value, dayjs().year());
    setYear(nextYear);
    setYearInput(String(nextYear));
    setSelectedMonth(selectionFrom(value, dayjs().month()));
  }, [show, value]);

  const applyYearInput = () => {
    const n = parseInt(yearInput, 10);
    if (!Number.isNaN(n) && n >= 1970 && n <= 2100) {
      setYear(n);
    } else {
      setYearInput(String(year));
    }
  };

  return (
    <Dialog
      open={show}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>选择时间</DialogTitle>
        </DialogHeader>
        <div className="mb-3 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const next = year - 1;
              setYear(next);
              setYearInput(String(next));
            }}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            className="h-10 w-28 text-center"
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            onBlur={applyYearInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') applyYearInput();
            }}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const next = year + 1;
              setYear(next);
              setYearInput(String(next));
            }}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((idx) => (
            <button
              key={idx}
              type="button"
              className={cn(
                'h-12 rounded-xl border text-sm',
                selectedMonth === idx
                  ? 'border-primary bg-primary text-white'
                  : 'border-border bg-card'
              )}
              onClick={() => {
                setSelectedMonth(idx);
                onChange({mode: 'month', date: dayjs(year + '-' + (idx + 1) + '-01')});
                close();
              }}
            >
              {idx + 1}月
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button
            variant={selectedMonth === 'year' ? 'default' : 'secondary'}
            onClick={() => {
              setSelectedMonth('year');
              onChange({mode: 'year', year: year});
              close();
            }}
          >
            {year}全年
          </Button>
          {allowAll ? (
            <Button
              variant={selectedMonth === 'all' ? 'default' : 'secondary'}
              onClick={() => {
                setSelectedMonth('all');
                onChange({mode: 'all'});
                close();
              }}
            >
              全部时间
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
});

export default PopUpMonthBox;
