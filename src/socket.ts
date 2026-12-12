
import { Client } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { API_URL } from "./lib/api";

export const stompClient = new Client({
  webSocketFactory: () =>
    new SockJS(`${API_URL}/ws`),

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
