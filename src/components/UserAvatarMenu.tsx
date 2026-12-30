import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ClipboardList,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Store,
  Trash2,
} from 'lucide-react';

interface UserAvatarMenuProps {
  uid: string;
  displayName: string;
  email: string | null;
  googlePhotoUrl: string | null;
  isAdmin: boolean;
  onOpenBookings: () => void;
  onOpenBusinessPortal: () => void;
  onListBusiness: () => void;
  onOpenAdmin: () => void;
  onSwitchPortal: () => void;
  onSignOut: () => void;
}

function getInitials(name: string, email: string | null): string {
  const cleaned = (name || email || 'U').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function avatarStorageKey(uid: string): string {
  return `8420_user_avatar_${uid}`;
}

function readStoredAvatar(uid: string): string | null {
  try {
    return window.localStorage.getItem(avatarStorageKey(uid));
  } catch {
    return null;
  }
}

function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const UserAvatarMenu: React.FC<UserAvatarMenuProps> = ({
  uid,
  displayName,
  email,
  googlePhotoUrl,
  isAdmin,
  onOpenBookings,
  onOpenBusinessPortal,
  onListBusiness,
  onOpenAdmin,
  onSwitchPortal,
  onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const [customAvatar, setCustomAvatar] = useState<string | null>(() => readStoredAvatar(uid));
  const [googlePhotoFailed, setGooglePhotoFailed] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCustomAvatar(readStoredAvatar(uid));
    setGooglePhotoFailed(false);
  }, [uid]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activePhoto = customAvatar || (!googlePhotoFailed ? googlePhotoUrl : null);
  const initials = getInitials(displayName, email);

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setPhotoError('');
    try {
      const dataUrl = await compressAvatarToDataUrl(file);
      try {
        window.localStorage.setItem(avatarStorageKey(uid), dataUrl);
      } catch {
        // Storage full fallback — still update current session visually
      }
      setCustomAvatar(dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not update photo.');
    }
  };

  const handleRemoveCustomPhoto = () => {
    try {
      window.localStorage.removeItem(avatarStorageKey(uid));
    } catch {
      // Ignore storage error
    }
    setCustomAvatar(null);
    setPhotoError('');
  };

  const closeAnd = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Account menu for ${displayName}`}
        aria-expanded={open}
        className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border-2 border-[#1B5E3F]/25 hover:border-[#1B5E3F] bg-[#1B5E3F] text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center cursor-pointer transition-colors shadow-xs"
      >
        {activePhoto ? (
          <img
            src={activePhoto}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!customAvatar) setGooglePhotoFailed(true);
            }}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl border border-[#E5E3DC] shadow-xl overflow-hidden z-50"
        >
          {/* User Identity & Avatar Upload */}
          <div className="p-4 bg-[#FAF9F6] border-b border-[#ECEAE3] space-y-2.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Change profile photo"
                className="relative w-12 h-12 rounded-full overflow-hidden bg-[#1B5E3F] text-white font-display font-bold text-base flex items-center justify-center shrink-0 border-2 border-white shadow-sm cursor-pointer group"
              >
                {activePhoto ? (
                  <img
                    src={activePhoto}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (!customAvatar) setGooglePhotoFailed(true);
                    }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
                <span className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera size={16} className="text-white" />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold text-sm text-[#181A1B] truncate">
                  {displayName}
                </p>
                {email && (
                  <p className="text-xs text-[#5E6266] truncate">{email}</p>
                )}
                {isAdmin && (
                  <p className="text-[11px] font-semibold text-[#1B5E3F]">Website Owner</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white border border-[#D4D0C5] hover:border-[#1B5E3F] text-[11px] font-semibold text-[#181A1B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera size={12} className="text-[#1B5E3F]" />
                <span>{customAvatar ? 'Change photo' : 'Upload photo'}</span>
              </button>
              {customAvatar && (
                <button
                  type="button"
                  onClick={handleRemoveCustomPhoto}
                  className="min-h-[30px] px-2 py-1 rounded-lg bg-white border border-[#E5E3DC] hover:border-[#B91C1C] text-[11px] font-medium text-[#5E6266] hover:text-[#B91C1C] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 size={12} />
                  <span>Reset</span>
                </button>
              )}
            </div>
            {photoError && <p className="text-[11px] text-[#B91C1C]">{photoError}</p>}
          </div>

          {/* Account & Portal Actions */}
          <div className="p-2 space-y-0.5 text-sm font-medium text-[#181A1B]">
            <button
              type="button"
              role="menuitem"
              onClick={closeAnd(onOpenBookings)}
              className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer text-left"
            >
              <ClipboardList size={16} className="text-[#1B5E3F] shrink-0" />
              <span>My Bookings</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={closeAnd(onOpenBusinessPortal)}
              className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer text-left"
            >
              <Store size={16} className="text-[#1B5E3F] shrink-0" />
              <span>Business Portal</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={closeAnd(onListBusiness)}
              className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#EEF5F0] text-[#1B5E3F] font-semibold flex items-center gap-2.5 cursor-pointer text-left"
            >
              <Plus size={16} className="shrink-0" />
              <span>List Your Business</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                role="menuitem"
                onClick={closeAnd(onOpenAdmin)}
                className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer text-left"
              >
                <Shield size={16} className="text-[#181A1B] shrink-0" />
                <span>Owner Admin</span>
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={closeAnd(onSwitchPortal)}
              className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer text-left text-[#42464A]"
            >
              <RefreshCw size={15} className="shrink-0" />
              <span>Switch portal</span>
            </button>
          </div>

          <div className="p-2 border-t border-[#ECEAE3]">
            <button
              type="button"
              role="menuitem"
              onClick={closeAnd(onSignOut)}
              className="w-full min-h-[40px] px-3 rounded-xl hover:bg-[#FEF2F2] text-[#B91C1C] text-sm font-semibold flex items-center gap-2.5 cursor-pointer text-left"
            >
              <LogOut size={16} className="shrink-0" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
