import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime";
import { useEffect, useMemo } from "react";
import { threadHasStarted } from "../components/ChatView.logic";
import { useComposerDraftStore, DraftId } from "../composerDraftStore";
import { SidebarInset } from "../components/ui/sidebar";
import { createThreadSelectorAcrossEnvironments } from "../storeSelectors";
import { selectThreadsAcrossEnvironments, useStore } from "../store";
import { buildThreadRouteParams } from "../threadRoutes";
import { ChatPaneWorkspace } from "../components/ChatPaneWorkspace";
import { chatPaneTargetKey, chatPaneTargetThreadKey, useChatPaneStore } from "../chatPaneStore";
import { useShallow } from "zustand/react/shallow";

function DraftChatThreadRouteView() {
  const navigate = useNavigate();
  const { draftId: rawDraftId } = Route.useParams();
  const draftId = DraftId.make(rawDraftId);
  const draftSession = useComposerDraftStore((store) => store.getDraftSession(draftId));
  const sidePaneTargets = useChatPaneStore((store) => store.sidePaneTargets);
  const existingThreadKeys = useStore(
    useShallow((store) =>
      selectThreadsAcrossEnvironments(store).map((thread) =>
        scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id)),
      ),
    ),
  );
  const draftPaneKeys = useComposerDraftStore(
    useShallow((store) =>
      Object.keys(store.draftThreadsByThreadKey).map((nextDraftId) => `draft:${nextDraftId}`),
    ),
  );
  const existingPaneKeySet = useMemo(
    () => new Set([...existingThreadKeys, ...draftPaneKeys]),
    [draftPaneKeys, existingThreadKeys],
  );
  const primaryPaneKey = `draft:${draftId}`;
  const primaryThreadKey = draftSession
    ? scopedThreadKey(scopeThreadRef(draftSession.environmentId, draftSession.threadId))
    : null;
  const renderedSidePaneTargets = useMemo(
    () =>
      sidePaneTargets.filter((target) => {
        const key = chatPaneTargetKey(target);
        const threadKey = chatPaneTargetThreadKey(target);
        return (
          key !== primaryPaneKey && threadKey !== primaryThreadKey && existingPaneKeySet.has(key)
        );
      }),
    [existingPaneKeySet, primaryPaneKey, primaryThreadKey, sidePaneTargets],
  );
  const serverThread = useStore(
    useMemo(
      () => createThreadSelectorAcrossEnvironments(draftSession?.threadId ?? null),
      [draftSession?.threadId],
    ),
  );
  const serverThreadStarted = threadHasStarted(serverThread);
  const canonicalThreadRef = useMemo(
    () =>
      draftSession?.promotedTo
        ? serverThreadStarted
          ? draftSession.promotedTo
          : null
        : serverThread
          ? {
              environmentId: serverThread.environmentId,
              threadId: serverThread.id,
            }
          : null,
    [draftSession?.promotedTo, serverThread, serverThreadStarted],
  );

  useEffect(() => {
    if (!canonicalThreadRef) {
      return;
    }
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(canonicalThreadRef),
      replace: true,
    });
  }, [canonicalThreadRef, navigate]);

  useEffect(() => {
    if (draftSession || canonicalThreadRef) {
      return;
    }
    void navigate({ to: "/", replace: true });
  }, [canonicalThreadRef, draftSession, navigate]);

  if (canonicalThreadRef) {
    return (
      <SidebarInset className="h-svh min-h-0 overflow-hidden overscroll-y-none bg-background text-foreground md:h-dvh">
        <ChatPaneWorkspace
          primaryTarget={{
            kind: "server",
            environmentId: canonicalThreadRef.environmentId,
            threadId: canonicalThreadRef.threadId,
          }}
          sidePaneTargets={renderedSidePaneTargets}
        />
      </SidebarInset>
    );
  }

  if (!draftSession) {
    return null;
  }

  return (
    <SidebarInset className="h-svh min-h-0 overflow-hidden overscroll-y-none bg-background text-foreground md:h-dvh">
      <ChatPaneWorkspace
        primaryTarget={{
          kind: "draft",
          draftId,
          environmentId: draftSession.environmentId,
          threadId: draftSession.threadId,
        }}
        sidePaneTargets={renderedSidePaneTargets}
      />
    </SidebarInset>
  );
}

export const Route = createFileRoute("/_chat/draft/$draftId")({
  component: DraftChatThreadRouteView,
});
