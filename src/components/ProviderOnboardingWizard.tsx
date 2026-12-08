import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  LogIn,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { IntegrationStatus, PortfolioPhoto, ProviderProfile, ServiceItem } from '../types';
import { evaluateProfileCompleteness } from '../utils/profileCompleteness';
import { compressImageFile } from '../utils/imageCompress';
import { WorkPhotoTile } from './PortfolioVisual';

interface ProviderOnboardingWizardProps {
  categories: string[];
  monthlyPriceZar: number;
  isSignedIn: boolean;
  userEmail: string;
  userName: string;
  integrationStatus: IntegrationStatus;
  onSignIn: () => Promise<void>;
  onCancel: () => void;
  onCompleteSignup: (providerData: Partial<ProviderProfile>) => Promise<ProviderProfile>;
  onActivateCheckout: (
    provider: ProviderProfile,
    gateway: 'payfast' | 'yoco' | 'auto'
  ) => Promise<void>;
}

const DEMO_WORK_OPTIONS = [
  { url: 'svg:plumbing-pipes', label: 'Plumbing / maintenance sample' },
  { url: 'svg:bakery-cupcakes', label: 'Baking / food sample' },
  { url: 'svg:electrical-solar', label: 'Electrical / solar sample' },
  { url: 'svg:mechanic-diagnostic', label: 'Mechanical / workshop sample' },
  { url: 'svg:garden-irrigation', label: 'Garden / outdoor sample' },
  { url: 'svg:cleaning-kitchen', label: 'Cleaning / home care sample' },
  { url: 'svg:tutor-desk', label: 'Tutoring / lessons sample' },
  { url: 'svg:beauty-hair', label: 'Beauty / hair sample' },
];

export const ProviderOnboardingWizard: React.FC<ProviderOnboardingWizardProps> = ({
  categories,
  monthlyPriceZar,
  isSignedIn,
  userEmail,
  userName,
  integrationStatus,
  onSignIn,
  onCancel,
  onCompleteSignup,
  onActivateCheckout,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [smsSent, setSmsSent] = useState(false);
  const [smsDemoCode, setSmsDemoCode] = useState('');
  const [smsNotice, setSmsNotice] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [smsError, setSmsError] = useState('');
  const [smsBusy, setSmsBusy] = useState(false);

  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');

  const [samplePreset, setSamplePreset] = useState(DEMO_WORK_OPTIONS[0].url);
  const [sampleCaption, setSampleCaption] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdProvider, setCreatedProvider] = useState<ProviderProfile | null>(null);

  const [form, setForm] = useState<ProviderProfile>({
    id: 'draft',
    ownerUid: 'draft',
    businessName: '',
    ownerName: userName || '',
    category: categories[0] || 'Plumbing',
    description: '',
    services: [{ id: 'srv-init', name: '', priceRange: '' }],
    serviceArea: 'Postmasburg Town & surrounding areas',
    workingHours: 'Mon–Fri 08:00–17:00, Sat 08:00–13:00',
    phone: '',
    phoneVerified: false,
    email: userEmail || '',
    profilePhoto: 'avatar:NP:#1B5E3F',
    workPhotos: [],
    yearsExperience: 3,
    qualifications: '',
    approvalStatus: 'pending',
    subscriptionStatus: 'expired',
    subscriptionEndsAt: '',
    profileViews: 0,
    requestsReceived: 0,
    joinedAt: '',
  });

  const [stepError, setStepError] = useState('');

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      ownerName: prev.ownerName || userName || '',
      email: prev.email || userEmail || '',
    }));
  }, [userName, userEmail]);

  const completeness = evaluateProfileCompleteness(form);

  const handleSendSmsOtp = async () => {
    if (form.phone.trim().length < 9) {
      setSmsError('Please enter your South African cellphone number first.');
      return;
    }
    setSmsError('');
    setSmsBusy(true);
    try {
      const res = await fetch('/api/sms/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send SMS code.');
      setSmsSent(true);
      setSmsDemoCode(data.demoCode || '');
      setSmsNotice(data.message || 'Verification code sent.');
    } catch (err) {
      setSmsError(err instanceof Error ? err.message : 'SMS send failed.');
    } finally {
      setSmsBusy(false);
    }
  };

  const handleVerifySmsOtp = async () => {
    setSmsError('');
    setSmsBusy(true);
    try {
      const res = await fetch('/api/sms/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone, code: smsCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid code.');
      setForm((prev) => ({
        ...prev,
        phone: data.normalizedPhone || prev.phone,
        phoneVerified: true,
        profilePhoto: prev.profilePhoto.startsWith('avatar:')
          ? `avatar:${(prev.businessName || prev.ownerName || '84')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase()}:#1B5E3F`
          : prev.profilePhoto,
      }));
    } catch (err) {
      setSmsError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSmsBusy(false);
    }
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'profile' | 'cover' | 'work'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, target === 'cover' ? 760 : 560, 0.62);
      if (target === 'profile') {
        setForm((prev) => ({ ...prev, profilePhoto: url }));
      } else if (target === 'cover') {
        setForm((prev) => ({ ...prev, coverPhoto: url }));
      } else {
        const photo: PortfolioPhoto = {
          id: `wp-${Date.now()}`,
          url,
          caption: sampleCaption.trim() || file.name.replace(/\.[^.]+$/, ''),
        };
        setForm((prev) => ({ ...prev, workPhotos: [...prev.workPhotos, photo] }));
        setSampleCaption('');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleFinishAndPay = async (
    payNow: boolean,
    gateway: 'payfast' | 'yoco' | 'auto' = 'auto'
  ) => {
    setSubmitError('');
    if (!isSignedIn) {
      setSubmitError('Please sign in with Google first so your business is saved to your account.');
      return;
    }
    if (form.businessName.trim().length < 2) {
      setSubmitError('Please go back to Step 1 and enter your business or personal name (at least 2 letters).');
      return;
    }
    if (form.ownerName.trim().length < 1) {
      setSubmitError('Please go back to Step 1 and enter your full name.');
      return;
    }
    setSubmitting(true);
    try {
      const cleanServices = form.services.filter(
        (s) => s.name.trim().length > 0 && s.priceRange.trim().length > 0
      );
      const created = await onCompleteSignup({
        ...form,
        services: cleanServices,
        subscriptionStatus: 'expired',
      });
      if (payNow) {
        await onActivateCheckout(created, gateway);
      }
      setCreatedProvider(created);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.startsWith('{')) {
        setSubmitError(
          'Could not save your business profile right now. Please check that your business name and details are valid and try again.'
        );
      } else {
        setSubmitError(raw || 'Could not submit business profile.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (createdProvider) {
    return (
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-[#E5E3DC] p-6 md:p-8 space-y-5">
        <div className="w-12 h-12 rounded-xl bg-[#EEF5F0] text-[#1B5E3F] flex items-center justify-center">
          <ShieldCheck size={26} />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[#181A1B]">
            Application saved to cloud &amp; sent for Admin Approval
          </h1>
          <p className="text-sm text-[#42464A] mt-2 leading-relaxed">
            Thank you! <strong>{createdProvider.businessName}</strong> is saved to your account with{' '}
            <strong>{completeness.percent}%</strong> profile completeness. Once an admin approves
            your listing in the Admin Panel, Postmasburg residents will see it in search.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] text-white font-semibold text-sm cursor-pointer"
        >
          Go to Provider Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5E6266]">
            Step {step} of 4 · New Provider Sign-Up
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-[#181A1B]">
            List your skill or business on 8420 Pages
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-medium cursor-pointer"
        >
          Back
        </button>
      </div>

      {!isSignedIn && (
        <div className="p-4 rounded-2xl bg-[#FEF9EC] border border-[#F5E0A3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#181A1B]">
              Sign in with Google to save your business listing
            </p>
            <p className="text-xs text-[#5E6266]">
              Your account links your business profile, requests, and subscription securely.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181A1B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <LogIn size={16} />
            <span>Sign in with Google</span>
          </button>
        </div>
      )}

      {/* Live Completeness Bar */}
      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-4 space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[#42464A]">Profile completeness required before going live</span>
          <span className="tabular-nums font-semibold text-[#1B5E3F]">{completeness.percent}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[#EFECE6] overflow-hidden">
          <div
            className="h-full bg-[#1B5E3F] transition-all duration-300"
            style={{ width: `${completeness.percent}%` }}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E5E3DC] p-5 md:p-7 space-y-6">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#181A1B]">
              1. Who you are &amp; SMS phone verification
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Business or personal name *</label>
                <input
                  type="text"
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  placeholder="e.g. Karoo Handyman Services"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Your full name *</label>
                <input
                  type="text"
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                  placeholder="e.g. Johan van Zyl"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Main category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email address *</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.co.za"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
            </div>

            {/* Real SMS OTP Verification */}
            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#181A1B]">
                  <Phone size={16} className="text-[#1B5E3F]" />
                  <span>Cellphone verification</span>
                </div>
                <span className="text-xs text-[#5E6266]">
                  SMS service:{' '}
                  <strong>
                    {integrationStatus.sms.activeSmsProvider === 'demo'
                      ? 'Demo OTP (add Twilio/Clickatell keys for live SMS)'
                      : integrationStatus.sms.activeSmsProvider.toUpperCase()}
                  </strong>
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="082 123 4567"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                />
                {!form.phoneVerified && (
                  <button
                    type="button"
                    disabled={smsBusy}
                    onClick={handleSendSmsOtp}
                    className="min-h-[44px] px-4 rounded-xl bg-[#181A1B] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {smsBusy ? 'Sending...' : 'Send SMS code'}
                  </button>
                )}
              </div>

              {smsSent && !form.phoneVerified && (
                <div className="p-3 rounded-lg bg-[#FEF9EC] border border-[#F5E0A3] space-y-2">
                  <p className="text-xs text-[#78350F]">
                    {smsNotice}{' '}
                    {smsDemoCode && (
                      <>
                        Demo code: <span className="font-mono font-bold">{smsDemoCode}</span>
                      </>
                    )}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={smsCode}
                      onChange={(e) => setSmsCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                      className="min-h-[42px] px-3 rounded-lg border border-[#D4D0C5] bg-white text-sm font-mono"
                    />
                    <button
                      type="button"
                      disabled={smsBusy}
                      onClick={handleVerifySmsOtp}
                      className="min-h-[42px] px-4 rounded-lg bg-[#1B5E3F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Verify code
                    </button>
                  </div>
                </div>
              )}

              {form.phoneVerified && (
                <p className="text-xs font-semibold text-[#1B5E3F] inline-flex items-center gap-1.5">
                  <Check size={15} />
                  <span>Phone number verified ({form.phone})</span>
                </p>
              )}
              {smsError && <p className="text-xs text-[#B91C1C]">{smsError}</p>}
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#181A1B]">
              2. Services, prices &amp; experience
            </h2>

            <div>
              <label className="block text-sm font-medium mb-1">
                Short description of what you do (20+ chars) *
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Tell Postmasburg residents what work you specialise in and why they can trust you."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4D0C5] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Service area *</label>
                <input
                  type="text"
                  value={form.serviceArea}
                  onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Working hours *</label>
                <input
                  type="text"
                  value={form.workingHours}
                  onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Years of experience *</label>
                <input
                  type="number"
                  min={0}
                  value={form.yearsExperience}
                  onChange={(e) =>
                    setForm({ ...form, yearsExperience: Number(e.target.value) || 0 })
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Qualifications or licences *
                </label>
                <input
                  type="text"
                  value={form.qualifications}
                  onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                  placeholder="e.g. Red Seal Electrician, or 6 yrs hands-on experience"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F0EEE8]">
              <label className="block text-sm font-medium">
                Services &amp; price ranges (add at least 1) *
              </label>
              {form.services.map((srv, idx) => (
                <div key={srv.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={srv.name}
                    onChange={(e) => {
                      const next = [...form.services];
                      next[idx] = { ...srv, name: e.target.value };
                      setForm({ ...form, services: next });
                    }}
                    placeholder="Service name (e.g. Call-out & inspection)"
                    className="sm:col-span-6 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                  />
                  <input
                    type="text"
                    value={srv.priceRange}
                    onChange={(e) => {
                      const next = [...form.services];
                      next[idx] = { ...srv, priceRange: e.target.value };
                      setForm({ ...form, services: next });
                    }}
                    placeholder="Price (e.g. R350 – R600)"
                    className="sm:col-span-5 min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                  />
                  {form.services.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          services: form.services.filter((s) => s.id !== srv.id),
                        })
                      }
                      className="sm:col-span-1 min-h-[44px] flex items-center justify-center text-[#B91C1C] cursor-pointer"
                      aria-label="Remove service"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}

              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  value={newServiceName}
                  onChange={(e) => setNewServiceName(e.target.value)}
                  placeholder="Another service name"
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
                />
                <input
                  type="text"
                  value={newServicePrice}
                  onChange={(e) => setNewServicePrice(e.target.value)}
                  placeholder="Price range"
                  className="w-40 min-h-[42px] px-3 rounded-xl border border-[#D4D0C5] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newServiceName.trim() || !newServicePrice.trim()) return;
                    const item: ServiceItem = {
                      id: `srv-${Date.now()}`,
                      name: newServiceName.trim(),
                      priceRange: newServicePrice.trim(),
                    };
                    setForm({ ...form, services: [...form.services, item] });
                    setNewServiceName('');
                    setNewServicePrice('');
                  }}
                  className="min-h-[42px] px-4 rounded-xl border border-[#181A1B] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={15} />
                  <span>Add service</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#181A1B]">
                3. Photos of your past work ({form.workPhotos.length} / 3 minimum)
              </h2>
              <p className="text-sm text-[#5E6266] mt-0.5">
                Upload at least 3 photos of jobs you have finished (or add trade sample cards).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                <Upload size={16} />
                <span>Upload profile logo / photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'profile')}
                  className="hidden"
                />
              </label>
              <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                <Upload size={16} />
                <span>
                  {form.coverPhoto ? 'Change cover image' : 'Add cover image (optional)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'cover')}
                  className="hidden"
                />
              </label>
            </div>

            {form.coverPhoto && (
              <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#5E6266]">
                    Optional cover image preview
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, coverPhoto: '' })}
                    className="text-xs text-[#B91C1C] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <img
                  src={form.coverPhoto}
                  alt="Cover preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-28 object-cover rounded-lg border border-black/8"
                />
              </div>
            )}

            {form.workPhotos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {form.workPhotos.map((wp) => (
                  <div key={wp.id} className="space-y-1">
                    <WorkPhotoTile url={wp.url} caption={wp.caption} />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          workPhotos: form.workPhotos.filter((x) => x.id !== wp.id),
                        })
                      }
                      className="text-xs text-[#B91C1C] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <p className="text-xs font-semibold text-[#181A1B]">Add a past work photo</p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <select
                  value={samplePreset}
                  onChange={(e) => setSamplePreset(e.target.value)}
                  className="sm:col-span-5 min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {DEMO_WORK_OPTIONS.map((o) => (
                    <option key={o.url} value={o.url}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={sampleCaption}
                  onChange={(e) => setSampleCaption(e.target.value)}
                  placeholder="Describe this completed job"
                  className="sm:col-span-4 min-h-[44px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      ...form,
                      workPhotos: [
                        ...form.workPhotos,
                        {
                          id: `wp-${Date.now()}`,
                          url: samplePreset,
                          caption: sampleCaption.trim() || 'Completed job in Postmasburg',
                        },
                      ],
                    });
                    setSampleCaption('');
                  }}
                  className="sm:col-span-3 min-h-[44px] px-3 rounded-xl bg-[#181A1B] text-white text-xs font-semibold cursor-pointer"
                >
                  Add work item
                </button>
              </div>
              <label className="min-h-[44px] px-4 py-2 rounded-xl border border-[#1B5E3F] text-[#1B5E3F] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
                <Upload size={15} />
                <span>Or upload real photo from device</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'work')}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}

        {/* STEP 4: SUBSCRIPTION (PAYFAST / YOCO / SANDBOX DEMO) */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#181A1B]">
                  4. Monthly listing subscription
                </h2>
                <p className="text-sm text-[#5E6266] mt-1">
                  Simple flat monthly fee so customers can find your business with zero commission.
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-display text-2xl font-bold text-[#1B5E3F] tabular-nums">
                  R{monthlyPriceZar}
                </span>
                <span className="block text-xs text-[#5E6266]">per month</span>
              </div>
            </div>

            {!completeness.isComplete && (
              <div className="p-4 rounded-xl bg-[#FEF9EC] border border-[#F5E0A3] text-sm text-[#78350F]">
                <strong>Heads up:</strong> Your profile is {completeness.percent}% complete.
                Missing: {completeness.missingLabels.join(', ')}. You can still save it now and
                finish those in your Profile Editor before going live.
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-2 text-sm">
              <div className="flex items-center gap-2 font-semibold text-[#181A1B]">
                <CreditCard size={18} className="text-[#1B5E3F]" />
                <span>
                  Payment gateway:{' '}
                  {integrationStatus.payments.activeGateway === 'demo'
                    ? 'Sandbox Demo (add PayFast or Yoco keys in Secrets to charge live cards/EFT)'
                    : integrationStatus.payments.activeGateway.toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-[#5E6266]">
                Supports PayFast recurring ZAR subscriptions and Yoco instant card checkout.
              </p>
            </div>

            {submitError && (
              <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] p-3 rounded-xl">{submitError}</p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinishAndPay(true, 'auto')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1B5E3F] hover:bg-[#154A31] text-white font-semibold text-sm cursor-pointer"
              >
                {submitting
                  ? 'Connecting checkout...'
                  : integrationStatus.payments.activeGateway === 'demo'
                  ? `Pay R${monthlyPriceZar} & Submit (Sandbox Demo)`
                  : `Pay R${monthlyPriceZar} with ${integrationStatus.payments.activeGateway.toUpperCase()}`}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinishAndPay(false)}
                className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D4D0C5] text-sm font-medium text-[#42464A] cursor-pointer"
              >
                Save without paying yet
              </button>
            </div>
          </div>
        )}

        {stepError && (
          <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] p-3 rounded-xl">{stepError}</p>
        )}

        <div className="pt-4 border-t border-[#F0EEE8] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setStepError('');
              setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D4D0C5] disabled:opacity-40 text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft size={16} />
            <span>Previous</span>
          </button>

          {step < 4 && (
            <button
              type="button"
              onClick={() => {
                setStepError('');
                if (step === 1) {
                  if (form.businessName.trim().length < 2) {
                    setStepError('Please enter your business or personal name (at least 2 letters).');
                    return;
                  }
                  if (form.ownerName.trim().length < 1) {
                    setStepError('Please enter your full name.');
                    return;
                  }
                }
                setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4);
              }}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#181A1B] hover:bg-[#1B5E3F] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Next step</span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
