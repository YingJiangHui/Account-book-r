/** @deprecated 使用 hooks/useAppStore */
export type TagAction = never;
export default function useTags() {
  throw new Error('useTags is removed; use useAppStore');
}
