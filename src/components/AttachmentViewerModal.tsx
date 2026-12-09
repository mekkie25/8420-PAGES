import React from 'react';
import { Download, FileText, X } from 'lucide-react';
import { AttachmentDoc } from '../types';
import { getAttachmentKindLabel } from '../utils/attachmentHelpers';

interface AttachmentViewerModalProps {
  attachment: AttachmentDoc | null;
  title?: string;
  onClose: () => void;
}

export const AttachmentViewerModal: React.FC<AttachmentViewerModalProps> = ({
  attachment,
  title,
  onClose,
}) => {
  if (!attachment) return null;
  const kind = getAttachmentKindLabel(attachment);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title || attachment.name}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-[#E5E3DC]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E5E3DC] flex items-center justify-between gap-3 bg-[#FAF9F6]">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#1B5E3F] uppercase tracking-wide">
              {kind === 'pdf'
                ? 'PDF Document'
                : kind === 'word'
                ? 'Word Document'
                : kind === 'image'
                ? 'Document Image'
                : 'Attached File'}
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#181A1B] truncate">
              {title || attachment.name}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={attachment.dataUrl}
              download={attachment.name}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download size={14} />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D4D0C5] bg-white flex items-center justify-center cursor-pointer"
              aria-label="Close document preview"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#F3F2EE] flex items-center justify-center min-h-[260px]">
          {kind === 'image' && (
            <img
              src={attachment.dataUrl}
              alt={attachment.name}
              className="max-w-full max-h-[70vh] object-contain rounded-xl bg-white border border-[#E5E3DC] shadow-sm"
            />
          )}

          {kind === 'pdf' && (
            <iframe
              src={attachment.dataUrl}
              title={attachment.name}
              className="w-full h-[68vh] rounded-xl bg-white border border-[#E5E3DC]"
            />
          )}

          {(kind === 'word' || kind === 'other') && (
            <div className="bg-white rounded-2xl border border-[#E5E3DC] p-6 max-w-md w-full text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center">
                <FileText size={28} />
              </div>
              <div className="space-y-1">
                <p className="font-display font-bold text-base text-[#181A1B] break-words">
                  {attachment.name}
                </p>
                <p className="text-xs text-[#5E6266]">
                  Word documents open externally on your device. Click Download below to view the
                  complete paperwork.
                </p>
              </div>
              <a
                href={attachment.dataUrl}
                download={attachment.name}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Download size={16} />
                <span>Download {attachment.name}</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
