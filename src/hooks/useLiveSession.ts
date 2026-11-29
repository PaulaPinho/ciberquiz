import { useCallback, useEffect, useRef, useState } from 'react';
import type { OptionId, ParticipantRecord, QuizSessionState } from '../types/quiz.ts';

function buildWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

export function useTeacherSession(
  initialCode: string,
  authToken: string,
  onUnauthorized?: (message?: string) => void
) {
  const [sessionCode, setSessionCode] = useState(initialCode.toUpperCase());
  const [session, setSession] = useState<QuizSessionState | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onUnauthorizedRef = useRef(onUnauthorized);

  useEffect(() => {
    onUnauthorizedRef.current = onUnauthorized;
  }, [onUnauthorized]);

  const fetchSnapshot = useCallback(
    async (code: string) => {
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(code)}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (res.status === 401) {
          onUnauthorizedRef.current?.('A sessão da professora expirou. Introduz o PIN novamente.');
          return;
        }
        if (!res.ok) throw new Error('Sessão não encontrada');
        const data = (await res.json()) as { session: QuizSessionState };
        setSession(data.session);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar sessão.');
      }
    },
    [authToken]
  );

  useEffect(() => {
    let active = true;
    fetchSnapshot(sessionCode);

    const connect = () => {
      if (!active) return;
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setConnected(true);
        setError(null);
        ws.send(JSON.stringify({ type: 'teacher:subscribe', sessionCode, token: authToken }));
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'session:state' && msg.session) {
            setSession(msg.session);
          } else if (msg.type === 'auth_error') {
            onUnauthorizedRef.current?.(msg.message || 'Sessão de professora expirada.');
          } else if (msg.type === 'error') {
            setError(msg.message || 'Erro de ligação.');
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnected(false);
        reconnectTimer.current = setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [sessionCode, authToken, fetchSnapshot]);

  const toggleSessionOpen = useCallback(
    async (isOpen: boolean) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({ type: 'teacher:toggle_open', sessionCode, isOpen, token: authToken })
        );
      } else {
        const res = await fetch(`/api/sessions/${encodeURIComponent(sessionCode)}/open`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ isOpen }),
        });
        if (res.status === 401) {
          onUnauthorizedRef.current?.('A sessão da professora expirou. Introduz o PIN novamente.');
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { session: QuizSessionState };
          setSession(data.session);
        }
      }
    },
    [sessionCode, authToken]
  );

  const toggleRevealQuestion = useCallback(
    (questionId: number) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'teacher:toggle_reveal',
            sessionCode,
            questionId,
            token: authToken,
          })
        );
      }
    },
    [sessionCode, authToken]
  );

  const createNewSession = useCallback(async () => {
    const res = await fetch('/api/sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status === 401) {
      onUnauthorizedRef.current?.('A sessão da professora expirou. Introduz o PIN novamente.');
      throw new Error('Não autenticado.');
    }
    if (!res.ok) throw new Error('Não foi possível criar uma nova sessão.');
    const data = (await res.json()) as { session: QuizSessionState };
    setSession(data.session);
    setSessionCode(data.session.code);
    return data.session;
  }, [authToken]);

  const resetCurrentSession = useCallback(async () => {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionCode)}/reset`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.status === 401) {
      onUnauthorizedRef.current?.('A sessão da professora expirou. Introduz o PIN novamente.');
      throw new Error('Não autenticado.');
    }
    if (!res.ok) throw new Error('Não foi possível reiniciar a sessão.');
    const data = (await res.json()) as { session: QuizSessionState };
    setSession(data.session);
  }, [sessionCode, authToken]);

  return {
    sessionCode,
    setSessionCode,
    session,
    connected,
    error,
    toggleSessionOpen,
    toggleRevealQuestion,
    createNewSession,
    resetCurrentSession,
  };
}

export function useStudentSession(sessionCode: string) {
  const [connected, setConnected] = useState(false);
  const [sessionOpen, setSessionOpen] = useState<boolean | null>(null);
  const [participant, setParticipant] = useState<ParticipantRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const participantRef = useRef<ParticipantRecord | null>(null);
  const pendingQueue = useRef<string[]>([]);

  useEffect(() => {
    participantRef.current = participant;
  }, [participant]);

  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    const normalized = sessionCode.trim().toUpperCase();

    const connect = () => {
      if (!active) return;
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setConnected(true);
        setError(null);
        const existing = participantRef.current;
        if (existing) {
          ws.send(
            JSON.stringify({
              type: 'student:join',
              sessionCode: normalized,
              participantId: existing.id,
              name: existing.name,
              className: existing.className,
              studentNumber: existing.studentNumber,
            })
          );
        } else {
          ws.send(JSON.stringify({ type: 'student:watch', sessionCode: normalized }));
        }
        while (pendingQueue.current.length > 0) {
          const item = pendingQueue.current.shift();
          if (item) ws.send(item);
        }
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'session:status') {
            setSessionOpen(Boolean(msg.isOpen));
          } else if (msg.type === 'student:joined' && msg.participant) {
            setParticipant(msg.participant);
            setError(null);
          } else if (msg.type === 'student:answer_ack' && msg.participant) {
            setParticipant(msg.participant);
          } else if (msg.type === 'error') {
            setError(msg.message || 'Erro ao comunicar com a sessão.');
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnected(false);
        reconnectTimer = setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [sessionCode]);

  const sendOrQueue = useCallback((payload: object) => {
    const serialized = JSON.stringify(payload);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(serialized);
    } else {
      pendingQueue.current.push(serialized);
    }
  }, []);

  const joinSession = useCallback(
    (name: string, className: string, studentNumber: string) => {
      setError(null);
      sendOrQueue({
        type: 'student:join',
        sessionCode: sessionCode.trim().toUpperCase(),
        name,
        className,
        studentNumber,
      });
    },
    [sessionCode, sendOrQueue]
  );

  const submitAnswer = useCallback(
    (
      questionId: number,
      selectedOptionId: OptionId | null,
      timeSpentSeconds: number,
      timedOut: boolean
    ) => {
      const current = participantRef.current;
      if (!current) return;
      sendOrQueue({
        type: 'student:answer',
        sessionCode: sessionCode.trim().toUpperCase(),
        participantId: current.id,
        questionId,
        selectedOptionId,
        timeSpentSeconds,
        timedOut,
      });
    },
    [sessionCode, sendOrQueue]
  );

  return {
    connected,
    sessionOpen,
    participant,
    error,
    joinSession,
    submitAnswer,
  };
}
