import { scopedThreadKey } from "@t3tools/client-runtime";
import type { EnvironmentId, ScopedThreadRef, ThreadId } from "@t3tools/contracts";
import { create } from "zustand";
import type { DraftId } from "./composerDraftStore";

export const MAX_CHAT_PANES = 4;

export type ChatPaneTarget =
  | {
      kind: "server";
      environmentId: EnvironmentId;
      threadId: ThreadId;
    }
  | {
      kind: "draft";
      draftId: DraftId;
      environmentId: EnvironmentId;
      threadId: ThreadId;
    };

interface ChatPaneStore {
  sidePaneTargets: ChatPaneTarget[];
  openThreadBeside: (threadRef: ScopedThreadRef) => void;
  openDraftBeside: (target: Extract<ChatPaneTarget, { kind: "draft" }>) => void;
  closePane: (target: ChatPaneTarget) => void;
  closeThreadPane: (threadRef: ScopedThreadRef) => void;
  reconcileThreadPanes: (input: {
    validPaneKeys: ReadonlySet<string>;
    excludedPaneKeys?: ReadonlySet<string>;
  }) => void;
}

export function chatPaneTargetKey(target: ChatPaneTarget): string {
  return target.kind === "draft"
    ? `draft:${target.draftId}`
    : scopedThreadKey({
        environmentId: target.environmentId,
        threadId: target.threadId,
      });
}

export function chatPaneTargetThreadKey(target: ChatPaneTarget): string {
  return scopedThreadKey({
    environmentId: target.environmentId,
    threadId: target.threadId,
  });
}

function threadRefToPaneTarget(
  threadRef: ScopedThreadRef,
): Extract<ChatPaneTarget, { kind: "server" }> {
  return {
    kind: "server",
    environmentId: threadRef.environmentId,
    threadId: threadRef.threadId,
  };
}

function appendPaneTarget(
  targets: readonly ChatPaneTarget[],
  target: ChatPaneTarget,
): ChatPaneTarget[] {
  const targetKey = chatPaneTargetKey(target);
  if (targets.some((candidate) => chatPaneTargetKey(candidate) === targetKey)) {
    return [...targets];
  }

  return [...targets, target].slice(-(MAX_CHAT_PANES - 1));
}

function paneTargetListsEqual(
  left: readonly ChatPaneTarget[],
  right: readonly ChatPaneTarget[],
): boolean {
  return (
    left.length === right.length &&
    left.every((target, index) => chatPaneTargetKey(target) === chatPaneTargetKey(right[index]!))
  );
}

export const useChatPaneStore = create<ChatPaneStore>((set) => ({
  sidePaneTargets: [],

  openThreadBeside: (threadRef) => {
    set((state) => {
      const nextTargets = appendPaneTarget(state.sidePaneTargets, threadRefToPaneTarget(threadRef));
      return paneTargetListsEqual(nextTargets, state.sidePaneTargets)
        ? state
        : { sidePaneTargets: nextTargets };
    });
  },

  openDraftBeside: (target) => {
    set((state) => {
      const nextTargets = appendPaneTarget(state.sidePaneTargets, target);
      return paneTargetListsEqual(nextTargets, state.sidePaneTargets)
        ? state
        : { sidePaneTargets: nextTargets };
    });
  },

  closePane: (target) => {
    set((state) => {
      const targetKey = chatPaneTargetKey(target);
      const nextTargets = state.sidePaneTargets.filter(
        (candidate) => chatPaneTargetKey(candidate) !== targetKey,
      );
      return nextTargets.length === state.sidePaneTargets.length
        ? state
        : { sidePaneTargets: nextTargets };
    });
  },

  closeThreadPane: (threadRef) => {
    set((state) => {
      const targetKey = chatPaneTargetKey(threadRefToPaneTarget(threadRef));
      const nextTargets = state.sidePaneTargets.filter(
        (candidate) => chatPaneTargetKey(candidate) !== targetKey,
      );
      return nextTargets.length === state.sidePaneTargets.length
        ? state
        : { sidePaneTargets: nextTargets };
    });
  },

  reconcileThreadPanes: ({ validPaneKeys, excludedPaneKeys }) => {
    set((state) => {
      const nextTargets = state.sidePaneTargets.filter((target) => {
        const key = chatPaneTargetKey(target);
        return validPaneKeys.has(key) && !(excludedPaneKeys?.has(key) ?? false);
      });
      return nextTargets.length === state.sidePaneTargets.length
        ? state
        : { sidePaneTargets: nextTargets };
    });
  },
}));
