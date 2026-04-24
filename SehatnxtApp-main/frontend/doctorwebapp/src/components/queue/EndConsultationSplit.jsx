import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { getApiErrorDetail } from '@/lib/apiError';

/**
 * Primary "End consultation" + dropdown "End with follow-up" (optional date / instructions modal).
 * Menu is portaled + position:fixed so it is not clipped by overflow-hidden / overflow-x-auto on tables.
 */
export default function EndConsultationSplit({
  disabled,
  busy,
  onEndNormal,
  onEndWithFollowUp,
  className = '',
  /** Smaller control for dense table toolbars */
  compact = false,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpInstructions, setFollowUpInstructions] = useState('');
  /** Whole split control — menu aligns flush under this box */
  const rootRef = useRef(null);
  const menuRef = useRef(null);
  const endingRef = useRef(false);
  const [menuRect, setMenuRect] = useState(null);

  const updateMenuPosition = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const margin = 8;
    /** Match split width so the menu sits directly under the full control */
    const width = Math.max(r.width, 200);
    const left = Math.max(margin, Math.min(r.left, window.innerWidth - width - margin));
    setMenuRect({
      top: r.bottom + 4,
      left,
      width,
    });
  }, []);

  useLayoutEffect(() => {
    if (!menuOpen) {
      setMenuRect(null);
      return;
    }
    updateMenuPosition();
    const onScroll = () => updateMenuPosition();
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [menuOpen, updateMenuPosition]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e) => {
      const t = e.target;
      if (rootRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [menuOpen]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setFollowUpDate('');
    setFollowUpInstructions('');
  }, []);

  const submitFollowUp = useCallback(async () => {
    if (busy || endingRef.current) return;
    endingRef.current = true;
    const payload = { is_follow_up: true };
    if (followUpDate) payload.follow_up_date = followUpDate;
    const ins = followUpInstructions.trim();
    if (ins) payload.follow_up_instructions = ins;
    try {
      await Promise.resolve(onEndWithFollowUp(payload));
      closeModal();
      setMenuOpen(false);
    } catch (err) {
      toast.error(getApiErrorDetail(err, 'Could not save follow-up. Try again.'));
    } finally {
      endingRef.current = false;
    }
  }, [busy, followUpDate, followUpInstructions, onEndWithFollowUp, closeModal]);

  const menuPortal =
    menuOpen &&
    menuRect &&
    createPortal(
      <div
        ref={menuRef}
        role="menu"
        className="fixed z-[300] rounded-xl border-2 border-cyan-400/70 bg-cyan-50 py-1 shadow-lg shadow-cyan-900/10 ring-1 ring-cyan-300/40"
        style={{
          top: menuRect.top,
          left: menuRect.left,
          width: menuRect.width,
          boxSizing: 'border-box',
        }}
      >
        <button
          type="button"
          role="menuitem"
          className="w-full px-4 py-2.5 text-left text-sm font-bold text-cyan-900 hover:bg-cyan-100/90 active:bg-cyan-200/80"
          onClick={() => {
            setMenuOpen(false);
            setModalOpen(true);
          }}
        >
          End with follow-up…
        </button>
      </div>,
      document.body,
    );

  return (
    <>
      <div ref={rootRef} className={`relative w-full ${className}`}>
        <div
          className={`flex w-full overflow-hidden rounded-xl border border-slate-800 shadow-sm ${compact ? 'rounded-lg' : ''}`}
        >
          <button
            type="button"
            disabled={disabled || busy}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (disabled || busy || endingRef.current) return;
              endingRef.current = true;
              setMenuOpen(false);
              Promise.resolve(onEndNormal())
                .catch(() => {
                  /* parent toast / rethrow handled in runStatus */
                })
                .finally(() => {
                  endingRef.current = false;
                });
            }}
            className={`min-w-0 flex-1 bg-slate-900 font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 ${compact ? 'py-2 text-xs' : 'py-3 text-sm'}`}
          >
            {busy ? '…' : 'End consultation'}
          </button>
          <div className="shrink-0 border-l border-slate-700">
            <button
              type="button"
              disabled={disabled || busy}
              onClick={() => setMenuOpen((o) => !o)}
              className={`flex h-full items-center justify-center bg-slate-900 text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 ${compact ? 'px-2' : 'px-3'}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="More end options"
            >
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      {menuPortal}

      {modalOpen && (
        <div className="fixed inset-0 z-[360] flex items-end justify-center bg-slate-900/50 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="follow-up-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h2 id="follow-up-title" className="text-lg font-black tracking-tight text-slate-900">
              End with follow-up
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Optional reminder for reception. Patient status stays completed.
            </p>
            <label className="mt-4 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Follow-up date
            </label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
            />
            <label className="mt-3 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Instructions
            </label>
            <textarea
              value={followUpInstructions}
              onChange={(e) => setFollowUpInstructions(e.target.value)}
              rows={3}
              placeholder="e.g. Review blood report in 1 week"
              className="mt-1 w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800"
            />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void submitFollowUp()}
                className="rounded-xl bg-[#2563eb] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Confirm & end
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
