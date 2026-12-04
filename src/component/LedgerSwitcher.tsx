import React, {useContext, useMemo, useState} from 'react';
import {ChevronDown, Plus} from 'components/icons';
import Context from 'contexts/context';
import {themePresets} from 'lib/themeTokens';
import {ThemeKey} from 'lib/types';
import monetaryUnit from 'lib/monetaryUnitFormat';
import {Button} from 'components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from 'components/ui/dialog';
import {Input} from 'components/ui/input';
import {cn} from 'lib/utils';

type Props = {
  className?: string;
};

const LedgerSwitcher: React.FC<Props> = ({className}) => {
  const {
    ledgers,
    currentLedger,
    currentLedgerId,
    setCurrentLedgerId,
    createLedger,
    allRecords,
    getAmount,
    categoryRecords,
  } = useContext(Context);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [themeKey, setThemeKey] = useState<ThemeKey>('gold');

  const activeLedgers = useMemo(
    () => ledgers.filter((l) => !l.archived || l.id === 'main'),
    [ledgers]
  );

  const spendOf = (ledgerId: string) => {
    const rs = allRecords.filter((r) => r.ledgerId === ledgerId);
    return getAmount(categoryRecords(rs)['-']);
  };

  return (
    <>
      <button
        type="button"
        className={cn(
          'inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold text-white',
          className
        )}
        onClick={() => setOpen(true)}
      >
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{background: themePresets[currentLedger.themeKey].primary}}
        />
        <span>{currentLedger.name}</span>
        <ChevronDown className="h-4 w-4 opacity-80" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80vh] overflow-auto p-0">
          <DialogHeader className="border-b border-border px-5 pt-5">
            <DialogTitle>切换账本</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 p-3">
            {activeLedgers.map((ledger) => (
              <button
                key={ledger.id}
                type="button"
                className={cn(
                  'flex w-full items-center justify-between rounded-xl border px-3 py-3 text-left',
                  ledger.id === currentLedgerId
                    ? 'border-primary bg-primary-soft'
                    : 'border-border bg-card'
                )}
                onClick={() => {
                  setCurrentLedgerId(ledger.id);
                  setOpen(false);
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{background: themePresets[ledger.themeKey].primary}}
                  />
                  <span className="font-medium">{ledger.name}</span>
                </div>
                <span className="text-sm text-muted">
                  支 ¥{monetaryUnit(spendOf(ledger.id), true)}
                </span>
              </button>
            ))}
            <Button
              variant="secondary"
              className="w-full"
              onClick={() => {
                setCreating(true);
                setOpen(false);
              }}
            >
              <Plus className="h-4 w-4" />
              新建子账本
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新建子账本</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="例如：长春滑雪"
              value={name}
              maxLength={16}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(themePresets) as ThemeKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  className={cn(
                    'rounded-xl border px-2 py-3 text-sm',
                    themeKey === key ? 'border-primary ring-2 ring-primary/30' : 'border-border'
                  )}
                  style={{background: themePresets[key].primarySoft, color: themePresets[key].primaryDeep}}
                  onClick={() => setThemeKey(key)}
                >
                  {themePresets[key].label}
                </button>
              ))}
            </div>
            <Button
              className="w-full"
              disabled={!name.trim()}
              onClick={() => {
                createLedger(name.trim(), themeKey);
                setName('');
                setThemeKey('gold');
                setCreating(false);
              }}
            >
              创建并进入
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default LedgerSwitcher;
