/**
 * Globaler UI-Zustand (Zustand): Toasts, Rückfrage "Nur dieser / alle zukünftigen",
 * Session-Detail-Sheet.
 */
import { create } from 'zustand';
import type { Scope } from './actions';

export interface Toast {
  id: number;
  message: string;
  action?: { label: string; run: () => void | Promise<void> };
}

interface ScopeRequest {
  resolve: (s: Scope | null) => void;
  destructive?: boolean;
}

interface UIState {
  toast?: Toast;
  showToast: (message: string, action?: Toast['action']) => void;
  hideToast: () => void;

  scopeRequest?: ScopeRequest;
  askScope: (destructive?: boolean) => Promise<Scope | null>;
  answerScope: (s: Scope | null) => void;

  sessionSheetId?: string;
  openSession: (id: string | undefined) => void;
}

let toastSeq = 0;

export const useUI = create<UIState>((set, get) => ({
  showToast: (message, action) => set({ toast: { id: ++toastSeq, message, action } }),
  hideToast: () => set({ toast: undefined }),

  askScope: (destructive) =>
    new Promise<Scope | null>((resolve) => set({ scopeRequest: { resolve, destructive } })),
  answerScope: (s) => {
    get().scopeRequest?.resolve(s);
    set({ scopeRequest: undefined });
  },

  openSession: (id) => set({ sessionSheetId: id }),
}));

/** Für Plan-Termine nachfragen, sonst direkt "single". */
export async function scopeFor(isPlan: boolean, destructive = false): Promise<Scope | null> {
  if (!isPlan) return 'single';
  return useUI.getState().askScope(destructive);
}
