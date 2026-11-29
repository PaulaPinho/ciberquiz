import { useState } from 'react';
import { ImageOff, Maximize2, X } from 'lucide-react';

interface QuestionImageFrameProps {
  src: string;
  alt: string;
  caption?: string;
  compact?: boolean;
}

export function QuestionImageFrame({ src, alt, caption, compact = false }: QuestionImageFrameProps) {
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  return (
    <>
      <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex flex-1 items-center justify-center rounded-lg bg-[#F6F8F9] p-4">
          {failed ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center text-slate-500">
              <ImageOff className="h-8 w-8 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700">Imagem do caso prático</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">{alt}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setZoomed(true)}
              aria-label="Ampliar imagem da questão"
              className="group relative flex w-full items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D9488]"
            >
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className={`mx-auto w-auto max-w-full rounded-lg object-contain shadow-xs transition-transform duration-200 group-hover:scale-[1.01] ${
                  compact ? 'max-h-60' : 'max-h-[480px]'
                }`}
              />
              <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-white opacity-90 transition-opacity group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5" />
                Ampliar
              </span>
            </button>
          )}
        </div>
        {caption && <p className="mt-3 text-xs text-slate-500">{caption}</p>}
      </div>

      {zoomed && !failed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Imagem ampliada do caso prático"
          onClick={() => setZoomed(false)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-auto rounded-xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              aria-label="Fechar ampliação"
              className="absolute top-3 right-3 rounded-lg bg-slate-900/85 p-2 text-white transition-colors hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[82vh] w-auto rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
