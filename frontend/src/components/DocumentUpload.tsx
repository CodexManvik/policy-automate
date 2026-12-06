import { useCallback, useRef, useState } from 'react';
import { FileUp, FileText, Image as ImageIcon, X, TriangleAlert, Loader, ChevronDown, ChevronRight } from 'lucide-react';
import { extractDocument } from '../services/adjudicationApi';
import type { DocumentExtractionResult, LineItemData } from '../types/claims';
import { formatInr } from '../lib/format';

interface UploadedDoc {
  id: string;
  filename: string;
  fileType: string;
  status: 'uploading' | 'done' | 'error';
  result: DocumentExtractionResult | null;
  error: string | null;
  previewUrl: string | null;
}

const ALLOWED_RE = /\.(pdf|png|jpe?g|tiff?|webp|bmp)$/i;

interface Props {
  updateLineItem: (index: number, key: keyof LineItemData, value: unknown) => void;
}

export function DocumentUpload({ updateLineItem }: Props) {
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const patch = useCallback((id: string, p: Partial<UploadedDoc>) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? { ...d, ...p } : d)));
  }, []);

  const upload = useCallback(async (files: FileList | File[]) => {
    for (const file of Array.from(files)) {
      const id = crypto.randomUUID();
      if (!ALLOWED_RE.test(file.name)) {
        setDocs((p) => [...p, { id, filename: file.name, fileType: file.type, status: 'error', result: null, error: 'Unsupported file type. Use PDF, PNG, JPG, TIFF, WebP or BMP.', previewUrl: null }]);
        continue;
      }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
      setDocs((p) => [...p, { id, filename: file.name, fileType: file.type, status: 'uploading', result: null, error: null, previewUrl }]);
      try {
        const result = await extractDocument(file);
        patch(id, { status: 'done', result });
        const e = result.extracted;
        if (e.discharge_summary) updateLineItem(0, 'discharge_summary', e.discharge_summary);
        if (e.condition_diagnosed) updateLineItem(0, 'condition_diagnosed', e.condition_diagnosed);
        if (e.admission_date) updateLineItem(0, 'admission_date', e.admission_date);
        if (e.discharge_date) updateLineItem(0, 'discharge_date', e.discharge_date);
        if (e.hospitalization_hours != null) updateLineItem(0, 'hospitalization_hours', e.hospitalization_hours);
        if (e.claimed_amount != null) updateLineItem(0, 'claimed_amount', e.claimed_amount);
        if (e.room_charges != null) updateLineItem(0, 'room_charges', e.room_charges);
        if (e.nursing_charges != null) updateLineItem(0, 'nursing_charges', e.nursing_charges);
        if (e.medical_practitioner_fees != null) updateLineItem(0, 'medical_practitioner_fees', e.medical_practitioner_fees);
        if (e.ot_charges != null) updateLineItem(0, 'ot_charges', e.ot_charges);
      } catch (err) {
        patch(id, { status: 'error', error: (err as Error).message || 'Extraction failed. Check that the backend and its LLM are running.' });
      }
    }
  }, [patch, updateLineItem]);

  const remove = (id: string) => {
    setDocs((prev) => {
      const d = prev.find((x) => x.id === id);
      if (d?.previewUrl) URL.revokeObjectURL(d.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
    if (openId === id) setOpenId(null);
  };

  return (
    <section className="border border-line rounded-lg bg-panel" aria-labelledby="docs-h">
      <input ref={inputRef} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.webp,.bmp" className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { if (e.target.files?.length) void upload(e.target.files); e.target.value = ''; }} />
      <div className="p-4">
        <h3 id="docs-h" className="font-display text-[15px] font-medium m-0">Clinical documents</h3>
        <p className="text-xs text-ink-3 mt-1 mb-3">Extracted fields fill the bill above. Review them before adjudicating.</p>
        <button type="button" onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) void upload(e.dataTransfer.files); }}
          className={`w-full flex items-center justify-center gap-2 rounded-md border border-dashed px-3 py-4 text-sm ${dragOver ? 'border-brand bg-brand-tint text-brand-deep' : 'border-line-strong text-ink-2 hover:bg-sunken'}`}>
          <FileUp aria-hidden size={16} />
          {dragOver ? 'Release to add files' : 'Choose files or drop them here (PDF, PNG, JPG, TIFF)'}
        </button>
      </div>
      {docs.length > 0 && (
        <ul className="m-0 p-0 list-none border-t border-line divide-y divide-line" aria-live="polite">
          {docs.map((d) => {
            const x = d.result?.extracted;
            const open = openId === d.id;
            return (
              <li key={d.id}>
                <div className="flex items-center gap-2.5 px-4 py-2.5">
                  <span className={d.status === 'error' ? 'text-fail' : 'text-ink-3'} aria-hidden>
                    {d.status === 'error' ? <TriangleAlert size={16} /> : d.status === 'uploading' ? <Loader size={16} className="spin" /> : d.fileType === 'application/pdf' ? <FileText size={16} /> : <ImageIcon size={16} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium m-0 truncate">{d.filename}</p>
                    <p className={`text-xs m-0 truncate ${d.status === 'error' ? 'text-fail' : 'text-ink-3'}`}>
                      {d.status === 'uploading' && 'Reading document'}
                      {d.status === 'error' && d.error}
                      {d.status === 'done' && (x?.condition_diagnosed ?? 'Extraction complete')}
                    </p>
                  </div>
                  {d.status === 'done' && (
                    <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : d.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand px-2 py-1 rounded hover:bg-brand-tint">
                      {open ? <ChevronDown aria-hidden size={14} /> : <ChevronRight aria-hidden size={14} />}Fields
                    </button>
                  )}
                  <button type="button" aria-label={`Remove ${d.filename}`} onClick={() => remove(d.id)} className="p-1 rounded text-ink-3 hover:text-fail hover:bg-fail-tint"><X aria-hidden size={14} /></button>
                </div>
                {open && x && (
                  <dl className="m-0 px-4 pb-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                    {d.previewUrl && <img src={d.previewUrl} alt={`Preview of ${d.filename}`} className="col-span-2 max-h-36 object-contain rounded border border-line bg-white mb-1" />}
                    {x.condition_diagnosed && (<><dt className="text-ink-3">Diagnosis</dt><dd className="m-0">{x.condition_diagnosed}</dd></>)}
                    {x.admission_date && (<><dt className="text-ink-3">Admission</dt><dd className="m-0 num">{x.admission_date}</dd></>)}
                    {x.discharge_date && (<><dt className="text-ink-3">Discharge</dt><dd className="m-0 num">{x.discharge_date}</dd></>)}
                    {x.hospitalization_hours != null && (<><dt className="text-ink-3">Duration</dt><dd className="m-0 num">{x.hospitalization_hours} h</dd></>)}
                    {x.claimed_amount != null && (<><dt className="text-ink-3">Total bill</dt><dd className="m-0 num">{formatInr(x.claimed_amount)}</dd></>)}
                    {x.room_charges != null && (<><dt className="text-ink-3">Room</dt><dd className="m-0 num">{formatInr(x.room_charges)}</dd></>)}
                    {x.nursing_charges != null && (<><dt className="text-ink-3">Nursing</dt><dd className="m-0 num">{formatInr(x.nursing_charges)}</dd></>)}
                    {x.medical_practitioner_fees != null && (<><dt className="text-ink-3">Practitioner</dt><dd className="m-0 num">{formatInr(x.medical_practitioner_fees)}</dd></>)}
                    {x.ot_charges != null && (<><dt className="text-ink-3">OT</dt><dd className="m-0 num">{formatInr(x.ot_charges)}</dd></>)}
                    {x.discharge_summary && (<><dt className="text-ink-3">Summary</dt><dd className="m-0 text-ink-2">{x.discharge_summary}</dd></>)}
                  </dl>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
