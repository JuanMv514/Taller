'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FormEvent, useEffect, useRef, useState } from 'react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedAction?: {
    label: string;
    href: string;
  };
  isError?: boolean;
}

const QUICK_REPLIES = [
  { label: 'Precio Pre-Técnico', prompt: '¿Cuánto vale la Pre-Técnico-Mecánica?' },
  { label: 'Turnos hoy', prompt: '¿Tienen turno hoy?' },
  { label: 'Agendar cita', prompt: 'Quiero agendar cita' },
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    '¡Hola! Soy el asistente de Taller Motor Norte en Barrio Colombia, Medellín. ¿En qué te ayudo hoy? Puedes preguntarme por precios en COP, disponibilidad o cómo seguir tu carro.',
};

export function ChatWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  async function sendMessage(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content:
              data.error ??
              'No pudimos procesar tu consulta en este momento. Llámanos al +57 300 123 4567.',
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          suggestedAction: data.suggestedAction,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Sin conexión con el servidor del taller. Intenta de nuevo o llama al +57 300 123 4567.',
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(inputValue);
  }

  if (pathname?.startsWith('/admin')) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-gutter-sm">
      {isOpen && (
        <section
          id="ai-chat-panel"
          aria-label="Asistente del taller"
          className="w-80 sm:w-96 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-lg overflow-hidden flex flex-col transition-all duration-surface-enter ease-surface-enter"
        >
          <header className="bg-light-secondary text-light-on-secondary px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="font-headline text-label-lg">Asistente Taller Motor Norte</span>
                <span className="font-body text-label-sm text-light-surface-container">
                  Cotizaciones, horarios y citas al instante
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar asistente"
              className="w-8 h-8 rounded flex items-center justify-center text-light-on-secondary hover:bg-light-on-surface-variant transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </header>

          <div
            ref={scrollContainerRef}
            aria-live="polite"
            className="p-gutter-md flex flex-col gap-gutter-sm max-h-72 overflow-y-auto bg-light-surface"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === 'user'
                    ? 'self-end bg-primary text-on-primary rounded p-3 text-body-md font-label max-w-[85%]'
                    : msg.isError
                      ? 'self-start bg-error-container border border-error rounded p-3 text-body-md text-on-error-container max-w-[85%]'
                      : 'self-start bg-light-surface-container-lowest border border-light-outline-variant rounded p-3 text-body-md text-light-on-surface max-w-[85%] flex flex-col gap-gutter-sm'
                }
              >
                <p className="whitespace-pre-line">{msg.content}</p>
                {msg.suggestedAction && (
                  <Link
                    href={msg.suggestedAction.href}
                    onClick={() => setIsOpen(false)}
                    className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface underline hover:text-primary self-start"
                  >
                    <span>{msg.suggestedAction.label}</span>
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                )}
              </div>
            ))}

            {messages.length === 1 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_REPLIES.map((qr) => (
                  <button
                    key={qr.label}
                    type="button"
                    onClick={() => void sendMessage(qr.prompt)}
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:border-light-on-surface transition-colors duration-state-change disabled:opacity-50"
                  >
                    {qr.label}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="self-start bg-light-surface-container-lowest border border-light-outline-variant rounded px-3 py-2 text-label-sm text-light-on-surface-variant">
                Escribiendo respuesta...
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-gutter-sm bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center gap-gutter-sm"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Escribe tu duda..."
              disabled={isLoading}
              aria-label="Escribe tu duda para el taller"
              className="flex-1 rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              aria-label="Enviar mensaje"
              className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-90 transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                send
              </span>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="ai-chat-panel"
        className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded-full bg-light-secondary text-light-on-secondary border border-light-outline-variant shadow-md hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
      >
        <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
          chat_bubble
        </span>
        <span className="font-label text-label-md">¿Dudas? Pregunta al taller</span>
      </button>
    </div>
  );
}
