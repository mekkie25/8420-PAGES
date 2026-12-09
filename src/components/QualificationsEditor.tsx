import React, { useRef, useState } from 'react';
import {
  Award,
  Eye,
  FileText,
  GraduationCap,
  Paperclip,
  Plus,
  Trash2,
} from 'lucide-react';
import { AttachmentDoc, QualificationItem } from '../types';
import { processUploadedAttachment } from '../utils/attachmentHelpers';
import { AttachmentViewerModal } from './AttachmentViewerModal';

interface QualificationsEditorProps {
  qualifications: QualificationItem[];
  onChange: (next: QualificationItem[]) => void;
  businessCategory?: string;
}

const QUALIFICATION_NAME_PRESETS = [
  'Red Seal Trade Certificate',
  'Trade Test Certificate',
  'National Diploma',
  'Higher Certificate',
  'Bachelor’s Degree',
  'Wireman’s Licence (DoEL)',
  'Gas Installer Registration (SAQCC)',
  'Food Safety & Hygiene Certificate',
  'First Aid & OHS Level 2',
  'SACE / Teaching Qualification',
  'SAICA / SAIPA Practice Registration',
  'Business Skills / Short Course',
];

const QUALIFICATION_LEVEL_PRESETS = [
  'NQF Level 4 / Matric',
  'NQF Level 5 / Higher Certificate',
  'NQF Level 6 / National Diploma',
  'NQF Level 7 / Bachelor’s Degree',
  'NQF Level 8 / Honours or Postgrad',
  'Red Seal Artisan Qualification',
  'Professional Registration / Licence',
  'Short Course / Trade Certificate',
];

export const QualificationsEditor: React.FC<QualificationsEditorProps> = ({
  qualifications,
  onChange,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [levelInput, setLevelInput] = useState(QUALIFICATION_LEVEL_PRESETS[5]);
  const [customLevel, setCustomLevel] = useState('');
  const [institutionInput, setInstitutionInput] = useState('');
  const [yearInput, setYearInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<AttachmentDoc | undefined>(undefined);
  const [attachError, setAttachError] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [viewingAttachment, setViewingAttachment] = useState<AttachmentDoc | null>(null);

  const newFileInputRef = useRef<HTMLInputElement>(null);

  const handleNewFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError('');
    try {
      const doc = await processUploadedAttachment(file);
      setPendingAttachment(doc);
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not attach document.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExistingFileAttach = async (
    qualId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError('');
    try {
      const doc = await processUploadedAttachment(file);
      onChange(
        qualifications.map((q) => (q.id === qualId ? { ...q, attachment: doc } : q))
      );
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not attach document.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAdd = () => {
    const cleanName = nameInput.trim();
    const resolvedLevel =
      levelInput === '__custom__' ? customLevel.trim() : levelInput.trim();
    const cleanInstitution = institutionInput.trim();

    if (!cleanName) {
      setErrorMsg('Please enter or select the qualification or licence name.');
      return;
    }

    const nextItem: QualificationItem = {
      id: `qual-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      level: resolvedLevel || 'Certificate / Trade Credential',
      institution: cleanInstitution || 'Recognised Institution',
      year: yearInput.trim() || undefined,
      attachment: pendingAttachment,
    };

    onChange([...qualifications, nextItem]);
    setNameInput('');
    setInstitutionInput('');
    setYearInput('');
    setCustomLevel('');
    setPendingAttachment(undefined);
    setAttachError('');
    setErrorMsg('');
  };

  const handleRemove = (id: string) => {
    onChange(qualifications.filter((q) => q.id !== id));
  };

  const handleUpdateField = (
    id: string,
    field: keyof QualificationItem,
    value: string
  ) => {
    onChange(
      qualifications.map((q) => (q.id === id ? { ...q, [field]: value } : q))
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5">
        <GraduationCap size={18} className="text-[#1B5E3F] shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-[#181A1B]">
            Stackable Qualifications &amp; Supporting Documents (Optional)
          </p>
          <p className="text-xs text-[#5E6266]">
            Add every degree, trade certificate, or licence separately with its name, level,
            institution, and an optional copy of your papers (PDF, Image, or Word doc) for
            customers to inspect.
          </p>
        </div>
      </div>

      {/* Existing Stacked Qualifications */}
      {qualifications.length > 0 && (
        <div className="space-y-2.5">
          {qualifications.map((qual, idx) => (
            <div
              key={qual.id}
              className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B5E3F] uppercase tracking-wide">
                  <Award size={13} />
                  Qualification #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(qual.id)}
                  className="text-xs text-[#B91C1C] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Trash2 size={13} />
                  <span>Remove</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                    Qualification name
                  </label>
                  <input
                    type="text"
                    value={qual.name}
                    onChange={(e) => handleUpdateField(qual.id, 'name', e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                    Level / NQF / Grade
                  </label>
                  <input
                    type="text"
                    value={qual.level}
                    onChange={(e) => handleUpdateField(qual.id, 'level', e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5E6266] mb-1">
                    Institution / Board
                  </label>
                  <input
                    type="text"
                    value={qual.institution}
                    onChange={(e) =>
                      handleUpdateField(qual.id, 'institution', e.target.value)
                    }
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              </div>

              {/* Supporting Document Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#ECEAE3]">
                {qual.attachment ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF5F0] border border-[#C6DFCD] text-[#1B5E3F] font-semibold">
                      <FileText size={13} />
                      <span className="truncate max-w-[200px]">{qual.attachment.name}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingAttachment(qual.attachment || null)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#181A1B] hover:text-[#1B5E3F] underline cursor-pointer"
                    >
                      <Eye size={13} />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(
                          qualifications.map((q) =>
                            q.id === qual.id ? { ...q, attachment: undefined } : q
                          )
                        )
                      }
                      className="text-xs text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Remove file
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#C7C2B6] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] cursor-pointer">
                    <Paperclip size={13} className="text-[#1B5E3F]" />
                    <span>Attach certificate / papers (optional: PDF, image, Word)</span>
                    <input
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={(e) => handleExistingFileAttach(qual.id, e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add New Stackable Qualification Box */}
      <div className="p-4 rounded-xl border border-dashed border-[#1B5E3F]/50 bg-[#EEF5F0]/35 space-y-3">
        <p className="text-xs font-bold text-[#1B5E3F] uppercase tracking-wide">
          + Add a Qualification or Certificate
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#181A1B] mb-1">
              1. Qualification / Course Name
            </label>
            <input
              type="text"
              list="qualification-name-presets"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="e.g. Red Seal Electrician, N6, BCom"
              className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
            />
            <datalist id="qualification-name-presets">
              {QUALIFICATION_NAME_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181A1B] mb-1">
              2. Level of Qualification
            </label>
            <select
              value={levelInput}
              onChange={(e) => setLevelInput(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
            >
              {QUALIFICATION_LEVEL_PRESETS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
              <option value="__custom__">Other / Custom level...</option>
            </select>
            {levelInput === '__custom__' && (
              <input
                type="text"
                value={customLevel}
                onChange={(e) => setCustomLevel(e.target.value)}
                placeholder="Type custom level..."
                className="w-full min-h-[38px] mt-1.5 px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#181A1B] mb-1">
              3. Institution / Issuing Body
            </label>
            <input
              type="text"
              value={institutionInput}
              onChange={(e) => setInstitutionInput(e.target.value)}
              placeholder="e.g. Kimberley TVET, UNISA, Dept of Labour"
              className="w-full min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
            />
          </div>
        </div>

        {/* Supporting File Attachment for Next Entry */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={newFileInputRef}
              type="file"
              accept="image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleNewFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => newFileInputRef.current?.click()}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D4D0C5] bg-white hover:border-[#1B5E3F] text-xs font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Paperclip size={13} className="text-[#1B5E3F]" />
              <span>
                {pendingAttachment ? 'Replace papers' : 'Attach certificate / paperwork (optional)'}
              </span>
            </button>

            {pendingAttachment && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-[#C6DFCD] text-xs">
                <FileText size={13} className="text-[#1B5E3F]" />
                <span className="font-medium text-[#181A1B] truncate max-w-[180px]">
                  {pendingAttachment.name}
                </span>
                <button
                  type="button"
                  onClick={() => setViewingAttachment(pendingAttachment)}
                  className="text-[#1B5E3F] font-semibold underline cursor-pointer"
                >
                  View
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAttachment(undefined)}
                  className="text-[#B91C1C] cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-36">
            <input
              type="text"
              value={yearInput}
              onChange={(e) => setYearInput(e.target.value)}
              placeholder="Year (optional)"
              className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm"
            />
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={16} />
            <span>Add Qualification</span>
          </button>
        </div>

        {(errorMsg || attachError) && (
          <p className="text-xs font-medium text-[#B91C1C]">{errorMsg || attachError}</p>
        )}
      </div>

      {viewingAttachment && (
        <AttachmentViewerModal
          attachment={viewingAttachment}
          onClose={() => setViewingAttachment(null)}
        />
      )}
    </div>
  );
};
