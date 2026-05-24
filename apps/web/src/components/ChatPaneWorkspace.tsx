import { scopedProjectKey, scopeProjectRef } from "@t3tools/client-runtime";
import { MessageSquarePlusIcon, XIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import {
  chatPaneTargetKey,
  chatPaneTargetThreadKey,
  MAX_CHAT_PANES,
  type ChatPaneTarget,
  useChatPaneStore,
} from "../chatPaneStore";
import { useComposerDraftStore } from "../composerDraftStore";
import { newDraftId, newThreadId } from "../lib/utils";
import { cn } from "~/lib/utils";
import { createThreadSelectorByRef } from "../storeSelectors";
import { useStore } from "../store";
import { DEFAULT_INTERACTION_MODE, DEFAULT_RUNTIME_MODE } from "../types";
import ChatView from "./ChatView";
import { Button } from "./ui/button";
import { Tooltip, TooltipPopup, TooltipTrigger } from "./ui/tooltip";

interface ChatPaneWorkspaceProps {
  primaryTarget: ChatPaneTarget;
  sidePaneTargets: readonly ChatPaneTarget[];
  onPrimaryDiffPanelOpen?: () => void;
  reservePrimaryTitleBarControlInset?: boolean;
}

interface ChatPaneDescriptor {
  key: string;
  target: ChatPaneTarget;
  primary: boolean;
}

export function ChatPaneWorkspace({
  primaryTarget,
  sidePaneTargets,
  onPrimaryDiffPanelOpen,
  reservePrimaryTitleBarControlInset = true,
}: ChatPaneWorkspaceProps) {
  const closePane = useChatPaneStore((state) => state.closePane);
  const openDraftBeside = useChatPaneStore((state) => state.openDraftBeside);
  const setLogicalProjectDraftThreadId = useComposerDraftStore(
    (state) => state.setLogicalProjectDraftThreadId,
  );
  const applyStickyState = useComposerDraftStore((state) => state.applyStickyState);
  const primaryServerThreadRef = useMemo(
    () =>
      primaryTarget.kind === "server"
        ? {
            environmentId: primaryTarget.environmentId,
            threadId: primaryTarget.threadId,
          }
        : null,
    [primaryTarget],
  );
  const primaryServerThread = useStore(
    useMemo(() => createThreadSelectorByRef(primaryServerThreadRef), [primaryServerThreadRef]),
  );
  const primaryDraftThread = useComposerDraftStore((state) =>
    primaryTarget.kind === "draft" ? state.getDraftSession(primaryTarget.draftId) : null,
  );
  const primaryThreadContext = primaryServerThread ?? primaryDraftThread;
  const panes = useMemo<ChatPaneDescriptor[]>(() => {
    const primaryKey = chatPaneTargetKey(primaryTarget);
    const seenPaneKeys = new Set<string>([primaryKey]);
    const seenThreadKeys = new Set<string>([chatPaneTargetThreadKey(primaryTarget)]);
    const nextPanes: ChatPaneDescriptor[] = [
      {
        key: primaryKey,
        target: primaryTarget,
        primary: true,
      },
    ];

    for (const target of sidePaneTargets) {
      const key = chatPaneTargetKey(target);
      const threadKey = chatPaneTargetThreadKey(target);
      if (seenPaneKeys.has(key) || seenThreadKeys.has(threadKey)) {
        continue;
      }
      seenPaneKeys.add(key);
      seenThreadKeys.add(threadKey);
      nextPanes.push({
        key,
        target,
        primary: false,
      });
    }

    return nextPanes;
  }, [primaryTarget, sidePaneTargets]);
  const paneCount = panes.length;
  const paneBasis = `${100 / Math.max(1, paneCount)}%`;
  const canOpenNewPane = Boolean(primaryThreadContext) && paneCount < MAX_CHAT_PANES;
  const newPaneTooltip = !primaryThreadContext
    ? "Open a chat before creating a side pane."
    : paneCount >= MAX_CHAT_PANES
      ? "Close a pane before adding another."
      : "New chat pane";
  const openNewPane = useCallback(() => {
    if (!primaryThreadContext || !canOpenNewPane) {
      return;
    }

    const draftId = newDraftId();
    const threadId = newThreadId();
    const projectRef = scopeProjectRef(
      primaryThreadContext.environmentId,
      primaryThreadContext.projectId,
    );
    const logicalProjectKey = `${scopedProjectKey(projectRef)}:side-pane:${draftId}`;
    const branch = primaryThreadContext.branch ?? null;
    const worktreePath = primaryThreadContext.worktreePath ?? null;
    const envMode = primaryDraftThread?.envMode ?? (worktreePath ? "worktree" : "local");

    setLogicalProjectDraftThreadId(logicalProjectKey, projectRef, draftId, {
      threadId,
      createdAt: new Date().toISOString(),
      branch,
      worktreePath,
      envMode,
      runtimeMode: primaryThreadContext.runtimeMode ?? DEFAULT_RUNTIME_MODE,
      interactionMode: primaryThreadContext.interactionMode ?? DEFAULT_INTERACTION_MODE,
    });
    applyStickyState(draftId);
    openDraftBeside({
      kind: "draft",
      draftId,
      environmentId: projectRef.environmentId,
      threadId,
    });
  }, [
    applyStickyState,
    canOpenNewPane,
    openDraftBeside,
    primaryDraftThread?.envMode,
    primaryThreadContext,
    setLogicalProjectDraftThreadId,
  ]);

  const newPaneButton = (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label="New chat pane"
            className="h-7 shrink-0 gap-1.5 px-2 text-xs"
            disabled={!canOpenNewPane}
            onClick={openNewPane}
            size="xs"
            variant="outline"
          >
            <MessageSquarePlusIcon className="size-3.5" />
            <span>New pane</span>
          </Button>
        }
      />
      <TooltipPopup side="bottom">{newPaneTooltip}</TooltipPopup>
    </Tooltip>
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
      <div className="flex h-10 shrink-0 items-center justify-end border-b border-border px-3">
        {newPaneButton}
      </div>
      <div className="flex min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        {panes.map((pane) => {
          const headerAccessory = pane.primary ? null : (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    aria-label="Close chat pane"
                    className="size-7 shrink-0"
                    onClick={() => closePane(pane.target)}
                    size="icon"
                    variant="ghost"
                  >
                    <XIcon className="size-3.5" />
                  </Button>
                }
              />
              <TooltipPopup side="bottom">Close pane</TooltipPopup>
            </Tooltip>
          );

          const commonProps = {
            reserveTitleBarControlInset: pane.primary && reservePrimaryTitleBarControlInset,
            diffMode: pane.primary ? ("route" as const) : ("disabled" as const),
            enableGlobalShortcuts: pane.primary,
            headerAccessory,
            ...(pane.primary && onPrimaryDiffPanelOpen
              ? { onDiffPanelOpen: onPrimaryDiffPanelOpen }
              : {}),
          };

          return (
            <section
              key={pane.key}
              className={cn(
                "flex min-h-0 min-w-0 flex-col border-border bg-background",
                pane.primary ? "border-l-0" : "border-l",
                paneCount > 1 && "min-w-[30rem]",
              )}
              style={{ flex: paneCount === 1 ? "1 1 100%" : `1 0 ${paneBasis}` }}
            >
              {pane.target.kind === "draft" ? (
                <ChatView
                  draftId={pane.target.draftId}
                  environmentId={pane.target.environmentId}
                  threadId={pane.target.threadId}
                  routeKind="draft"
                  {...commonProps}
                />
              ) : (
                <ChatView
                  environmentId={pane.target.environmentId}
                  threadId={pane.target.threadId}
                  routeKind="server"
                  {...commonProps}
                />
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
