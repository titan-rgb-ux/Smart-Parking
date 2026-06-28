import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";

export function useSocketSlots({ onSlotUpdate } = {}) {
  const [connected, setConnected] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = io();

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("slot:update", (data) => {
      queryClient.invalidateQueries({ queryKey: ["slots"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      if (onSlotUpdate) onSlotUpdate(data);
    });

    socket.on("activity:new", () => {
      queryClient.invalidateQueries({ queryKey: ["activity"] });
    });

    return () => socket.disconnect();
  }, [queryClient]);

  return { connected };
}
