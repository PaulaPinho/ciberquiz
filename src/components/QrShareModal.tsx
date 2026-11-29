import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, X } from 'lucide-react';

interface QrShareModalProps {
  open: boolean;
  sessionCode: string;
  joinUrl: string;
  onClose: () => void;
}

export function QrShareModal({ open, sessionCode, joinUrl, onClose }: QrShareModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: 280,
      margin: 2,
      color: {
        dark: '#181A1B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, joinUrl, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked in sandbox
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="qr-modal-title" className="text-lg font-bold text-slate-900">
              Partilhar acesso com a turma
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Projeta este código no quadro ou envia o link aos alunos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de partilha"
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center rounded-xl border border-slate-200 bg-[#F6F8F9] p-6">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Código QR para aceder à sessão ${sessionCode}`}
              referrerPolicy="no-referrer"
              className="h-56 w-56 rounded-lg border border-slate-200 bg-white p-2"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm text-slate-500">
              A gerar código QR...
            </div>
          )}

          <div className="mt-5 text-center">
            <p className="text-xs font-medium text-slate-500">Código da sessão</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-[0.18em] text-[#181A1B] tabular-nums">
              {sessionCode}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="share-link-input" className="block text-xs font-medium text-slate-600">
            Link direto para os alunos
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id="share-link-input"
              type="text"
              readOnly
              value={joinUrl}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0F766E] whitespace-nowrap"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span>6 questões · 2 min por questão</span>
            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0D9488] hover:underline"
            >
              Abrir num separador
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
