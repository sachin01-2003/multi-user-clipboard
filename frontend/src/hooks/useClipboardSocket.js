import { useEffect, useRef, useState, useCallback } from 'react';
import { getAccessToken } from '../utils/auth';

export function useClipboardSocket(onMessage, onReconnect) {
  const socketRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const [connected, setConnected] = useState(false);

  // Keep references to handlers to avoid resetting useEffect
  const onMessageRef = useRef(onMessage);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  const connect = useCallback(() => {
    const token = getAccessToken();
    if (!token) {
      console.log('[WebSocket] No access token found. Skipping connection.');
      return;
    }

    // Central API base URL configuration from environment variables
    const apiURL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
    const wsProtocol = apiURL.startsWith('https') ? 'wss:' : 'ws:';
    
    // Extract hostname and port (e.g. 192.168.1.10:8000)
    const host = apiURL.replace(/^https?:\/\//, '');
    const wsUrl = `${wsProtocol}//${host}/ws/clipboard/?token=${token}`;

    console.log(`[WebSocket] Establishing connection to: ${wsUrl}`);
    const socket = new WebSocket(wsUrl);
    socketRef.current = socket;

    socket.onopen = () => {
      console.log('[WebSocket] Connection successfully opened.');
      setConnected(true);
      if (onReconnectRef.current) {
        // Trigger REST API sync refetch upon successful connection/reconnection
        onReconnectRef.current();
      }
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        console.log('[WebSocket] Received real-time event:', payload);
        if (onMessageRef.current) {
          onMessageRef.current(payload);
        }
      } catch (err) {
        console.error('[WebSocket] Failed parsing incoming payload:', err);
      }
    };

    socket.onclose = (event) => {
      console.log(`[WebSocket] Connection closed (code: ${event.code}). Reconnecting in 3s...`);
      setConnected(false);
      socketRef.current = null;
      reconnectTimeoutRef.current = setTimeout(connect, 3000);
    };

    socket.onerror = (error) => {
      console.error('[WebSocket] Socket connection encountered error:', error);
      socket.close();
    };
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.onclose = null; // Prevent reconnect on deliberate unmount
        socketRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [connect]);

  return { connected };
}
