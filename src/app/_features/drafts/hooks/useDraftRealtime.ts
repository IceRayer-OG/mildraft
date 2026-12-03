"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PusherClient, { type Channel } from "pusher-js";
import { toast } from "sonner";
import { env } from "~/env";
import type {
  PickMadeEventPayload,
  TurnStartedEventPayload,
  PickOverdueEventPayload,
} from "~/server/pusher/types";

interface UseDraftRealtimeOptions {
  draftId: number;
  onPickMade?: (data: PickMadeEventPayload) => void;
  onTurnStarted?: (data: TurnStartedEventPayload) => void;
  onPickOverdue?: (data: PickOverdueEventPayload) => void;
}

interface ChannelListenerCallbacks {
  onPickMade?: (data: PickMadeEventPayload) => void;
  onTurnStarted?: (data: TurnStartedEventPayload) => void;
  onPickOverdue?: (data: PickOverdueEventPayload) => void;
  onRefresh: () => void;
  onConnectionState: (connected: boolean) => void;
}

interface ChannelEntry {
  channel: Channel;
  listeners: Set<ChannelListenerCallbacks>;
}

let sharedClient: PusherClient | null = null;
let totalSubscribers = 0;
const activeChannels = new Map<string, ChannelEntry>();

function getOrCreatePusherClient(): PusherClient | null {
  const pusherKey = env.NEXT_PUBLIC_PUSHER_KEY;
  if (!pusherKey) return null;

  if (!sharedClient) {
    sharedClient = new PusherClient(pusherKey, {
      cluster: env.NEXT_PUBLIC_PUSHER_CLUSTER ?? "us3",
    });
  }
  return sharedClient;
}

export function useDraftRealtime({
  draftId,
  onPickMade,
  onTurnStarted,
  onPickOverdue,
}: UseDraftRealtimeOptions) {
  const router = useRouter();
  const [isConnected, setIsConnected] = useState(false);

  const callbacksRef = useRef({
    onPickMade,
    onTurnStarted,
    onPickOverdue,
    router,
  });

  useEffect(() => {
    callbacksRef.current = {
      onPickMade,
      onTurnStarted,
      onPickOverdue,
      router,
    };
  }, [onPickMade, onTurnStarted, onPickOverdue, router]);

  useEffect(() => {
    const pusher = getOrCreatePusherClient();
    if (!pusher) {
      return;
    }

    totalSubscribers += 1;
    const channelName = `draft-${draftId}`;
    let entry = activeChannels.get(channelName);

    const listener: ChannelListenerCallbacks = {
      onPickMade: (data) => callbacksRef.current.onPickMade?.(data),
      onTurnStarted: (data) => callbacksRef.current.onTurnStarted?.(data),
      onPickOverdue: (data) => callbacksRef.current.onPickOverdue?.(data),
      onRefresh: () => callbacksRef.current.router.refresh(),
      onConnectionState: setIsConnected,
    };

    if (!entry) {
      const channel = pusher.subscribe(channelName);
      const listeners = new Set<ChannelListenerCallbacks>();
      entry = { channel, listeners };
      activeChannels.set(channelName, entry);

      channel.bind("pick-made", (data: PickMadeEventPayload) => {
        toast.info(`Pick #${data.pickNumber} Complete`, {
          description: `${data.teamName} selected ${data.playerName}`,
        });
        let refreshed = false;
        for (const sub of listeners) {
          sub.onPickMade?.(data);
          if (!refreshed) {
            sub.onRefresh();
            refreshed = true;
          }
        }
      });

      channel.bind("turn-started", (data: TurnStartedEventPayload) => {
        if (data.teamName) {
          toast.info("On The Clock", {
            description: `${data.teamName} is now selecting`,
          });
        }
        let refreshed = false;
        for (const sub of listeners) {
          sub.onTurnStarted?.(data);
          if (!refreshed) {
            sub.onRefresh();
            refreshed = true;
          }
        }
      });

      channel.bind("pick-overdue", (data: PickOverdueEventPayload) => {
        toast.warning("Pick Timed Out", {
          description: `Pick #${data.pickNumber ?? ""} (${data.teamName ?? "Team"}) deadline passed`,
        });
        let refreshed = false;
        for (const sub of listeners) {
          sub.onPickOverdue?.(data);
          if (!refreshed) {
            sub.onRefresh();
            refreshed = true;
          }
        }
      });
    }

    entry.listeners.add(listener);
    setIsConnected(pusher.connection.state === "connected");

    const handleConnected = () => setIsConnected(true);
    const handleDisconnected = () => setIsConnected(false);
    pusher.connection.bind("connected", handleConnected);
    pusher.connection.bind("disconnected", handleDisconnected);

    return () => {
      pusher.connection.unbind("connected", handleConnected);
      pusher.connection.unbind("disconnected", handleDisconnected);

      const currentEntry = activeChannels.get(channelName);
      if (currentEntry) {
        currentEntry.listeners.delete(listener);
        if (currentEntry.listeners.size === 0) {
          currentEntry.channel.unbind_all();
          pusher.unsubscribe(channelName);
          activeChannels.delete(channelName);
        }
      }

      totalSubscribers -= 1;
      if (totalSubscribers <= 0 && sharedClient) {
        sharedClient.disconnect();
        sharedClient = null;
        totalSubscribers = 0;
      }
    };
  }, [draftId]);

  return { isConnected };
}
