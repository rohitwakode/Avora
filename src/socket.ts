
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";

export const stompClient = new Client({
  webSocketFactory: () =>
    new SockJS(`${import.meta.env.VITE_API_URL}/ws`),

  reconnectDelay: 5000,

  heartbeatIncoming: 10000,
  heartbeatOutgoing: 10000,

  onConnect: () => {
    console.log("WebSocket connected");
  },

  onStompError: (frame) => {
    console.error("STOMP error:", frame.headers.message);
  },

  onWebSocketError: (error) => {
    console.error("WebSocket error:", error);
  }
});
