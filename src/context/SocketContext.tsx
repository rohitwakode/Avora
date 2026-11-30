
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode
} from "react";

import { stompClient } from "../socket";

interface SocketContextType {
  connected: boolean;
  stompClient: typeof stompClient;
}

const SocketContext = createContext<SocketContextType | null>(null);

interface SocketProviderProps {
  children: ReactNode;
  token: string | null;
}

export function SocketProvider({
  children,
  token
}: SocketProviderProps) {

  const [connected, setConnected] = useState(false);

  useEffect(() => {

    if (!token) {
      stompClient.deactivate();
      setConnected(false);
      return;
    }

    stompClient.connectHeaders = {
      Authorization: `Bearer ${token}`
    };

    stompClient.onConnect = () => {
      setConnected(true);
    };

    stompClient.onDisconnect = () => {
      setConnected(false);
    };

    stompClient.onWebSocketClose = () => {
      setConnected(false);
    };

    stompClient.activate();

    return () => {
      stompClient.deactivate();
      setConnected(false);
    };

  }, [token]);

  return (
    <SocketContext.Provider
      value={{ connected, stompClient }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);

  if (!context) {
    throw new Error(
      "useSocket must be used inside SocketProvider"
    );
  }

  return context;
}
