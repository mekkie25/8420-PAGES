import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  LogIn,
  Phone,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { IntegrationStatus, PortfolioPhoto, ProviderProfile } from '../types';
import { evaluateProfileCompleteness } from '../utils/profileCompleteness';
import { compressImageFile } from '../utils/imageCompress';
import { checkProhibitedContent } from '../utils/contentModeration';
import { CategorizedPhotosEditor, ServiceCatalogEditor } from './ProviderCatalogEditor';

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
  { url: 'svg:bakery-cake', label: 'Bakery cake sample' },
  { url: 'svg:bakery-cupcakes', label: 'Bakery cupcakes sample' },
  { url: 'svg:bakery-muffins', label: 'Bakery muffins sample' },
  { url: 'svg:bakery-bread', label: 'Bakery bread sample' },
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
    services: [],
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
    contactStartTime: '08:00',
    contactEndTime: '17:00',
    allowInAppChat: true,
    allowCall: true,
    allowWhatsApp: true,
    allowEmail: true,
    websiteUrl: '',
  });

  const [stepError, setStepError] = useState('');
  const [customCategory, setCustomCategory] = useState('');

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
    target: 'profile' | 'cover'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageFile(file, target === 'cover' ? 760 : 560, 0.62);
      if (target === 'profile') {
        setForm((prev) => ({ ...prev, profilePhoto: url }));
      } else {
        setForm((prev) => ({ ...prev, coverPhoto: url }));
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleWorkFileUpload = async (
    file: File,
    caption: string,
    photoSubCategory: string
  ) => {
    try {
      const url = await compressImageFile(file, 560, 0.62);
      const photo: PortfolioPhoto = {
        id: `wp-${Date.now()}`,
        url,
        caption: caption.trim() || file.name.replace(/\.[^.]+$/, ''),
        subCategory: photoSubCategory,
      };
      setForm((prev) => ({ ...prev, workPhotos: [...prev.workPhotos, photo] }));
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
    const finalCategory =
      form.category === 'Other Services' && customCategory.trim().length >= 2
        ? customCategory.trim().slice(0, 60)
        : form.category;
    const mod = checkProhibitedContent([
      { label: 'businessName', text: form.businessName },
      { label: 'ownerName', text: form.ownerName },
      { label: 'category', text: finalCategory },
      { label: 'description', text: form.description },
      { label: 'qualifications', text: form.qualifications },
      {
        label: 'services',
        text: form.services.map((s) => `${s.name} ${s.subCategory || ''}`).join(' '),
      },
    ]);
    if (!mod.allowed) {
      setSubmitError(
        mod.reason ||
          'Prohibited services or illegal content cannot be listed on 8420 Pages.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const cleanServices = form.services.filter(
        (s) => s.name.trim().length > 0 && s.priceRange.trim().length > 0
      );
      const created = await onCompleteSignup({
        ...form,
        category: finalCategory,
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
                  onChange={(e) => {
                    setForm({ ...form, category: e.target.value });
                    if (e.target.value !== 'Other Services') {
                      setCustomCategory('');
                    }
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {form.category === 'Other Services' && (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    maxLength={60}
                    placeholder="Optional: type your exact trade (e.g. Borehole Drilling)"
                    className="mt-2 w-full min-h-[44px] px-3.5 rounded-xl border border-[#D4D0C5] text-sm"
                  />
                )}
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

            <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#ECEAE3] space-y-3">
              <p className="text-xs font-semibold text-[#181A1B]">
                Contact channels &amp; available hours (for Calls &amp; WhatsApp)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available from
                  </label>
                  <input
                    type="time"
                    value={form.contactStartTime || ''}
                    onChange={(e) => setForm({ ...form, contactStartTime: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Available until
                  </label>
                  <input
                    type="time"
                    value={form.contactEndTime || ''}
                    onChange={(e) => setForm({ ...form, contactEndTime: e.target.value })}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5E6266] mb-1">
                    Website / Page URL (optional)
                  </label>
                  <input
                    type="url"
                    maxLength={240}
                    value={form.websiteUrl || ''}
                    onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#D4D0C5] bg-white text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowInAppChat !== false}
                    onChange={(e) => setForm({ ...form, allowInAppChat: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>In-App Chat</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowCall !== false}
                    onChange={(e) => setForm({ ...form, allowCall: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Phone Call</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowWhatsApp !== false}
                    onChange={(e) => setForm({ ...form, allowWhatsApp: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>WhatsApp</span>
                </label>
                <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E5E3DC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowEmail !== false}
                    onChange={(e) => setForm({ ...form, allowEmail: e.target.checked })}
                    className="accent-[#1B5E3F]"
                  />
                  <span>Email</span>
                </label>
              </div>
            </div>

            <div className="pt-2 border-t border-[#F0EEE8]">
              <ServiceCatalogEditor
                category={
                  form.category === 'Other Services' && customCategory.trim()
                    ? customCategory.trim()
                    : form.category
                }
                services={form.services}
                onChange={(nextServices) => setForm({ ...form, services: nextServices })}
              />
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

            <CategorizedPhotosEditor
              category={
                form.category === 'Other Services' && customCategory.trim()
                  ? customCategory.trim()
                  : form.category
              }
              workPhotos={form.workPhotos}
              samplePresets={DEMO_WORK_OPTIONS}
              onUpdatePhotos={(nextPhotos) => setForm({ ...form, workPhotos: nextPhotos })}
              onUploadWorkFile={handleWorkFileUpload}
            />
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

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E5E3DC] text-xs text-[#42464A] space-y-1">
              <p className="font-semibold text-[#181A1B]">
                Advertiser Responsibility &amp; Safety Rules
              </p>
              <p>
                8420 Pages is an advertising directory only and is not responsible for agreements,
                workmanship, quotes, or payments between you and customers. Illegal drugs,
                prostitution/adult services, weapons, and fraudulent listings are strictly prohibited.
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
                  const step1Cat =
                    form.category === 'Other Services' && customCategory.trim().length >= 2
                      ? customCategory.trim()
                      : form.category;
                  const mod = checkProhibitedContent([
                    { label: 'businessName', text: form.businessName },
                    { label: 'ownerName', text: form.ownerName },
                    { label: 'category', text: step1Cat },
                    { label: 'description', text: form.description },
                  ]);
                  if (!mod.allowed) {
                    setStepError(mod.reason || 'Prohibited content is not allowed.');
                    return;
                  }
                }
                if (step === 2) {
                  const mod2 = checkProhibitedContent([
                    { label: 'qualifications', text: form.qualifications },
                    {
                      label: 'services',
                      text: form.services.map((s) => `${s.name} ${s.subCategory || ''}`).join(' '),
                    },
                  ]);
                  if (!mod2.allowed) {
                    setStepError(mod2.reason || 'Prohibited content is not allowed.');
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
