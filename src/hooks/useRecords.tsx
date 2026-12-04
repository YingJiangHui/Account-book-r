/** @deprecated 使用 hooks/useAppStore */
export type RecordAction = never;
export default function useRecords() {
  throw new Error('useRecords is removed; use useAppStore');
}
