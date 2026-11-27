import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { X, Upload, CheckCircle2, Trash2, MapPin } from 'lucide-react';
import {
  CITY_WARDS,
  DISTRICT_ADDRESSES,
  ISSUE_CATEGORIES,
  getDistrictAddress,
  getDistrictCoordinates,
  getDistrictLandmark,
  getSubDistricts,
} from '../types';
import type {
  AuthUser,
  CityWard,
  IssueCategory,
  IssuePriority,
  PublicIssue,
} from '../types';
import { DistrictMap } from './DistrictMap';
import { createIssue } from '../utils/api';

interface ReportIssueModalProps {
  currentUser: AuthUser;
  onClose: () => void;
  onCreated: (issue: PublicIssue) => void;
}

async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ReportIssueModal({ currentUser, onClose, onCreated }: ReportIssueModalProps) {
  const initialDistrict: CityWard = currentUser.ward || 'Chennai';
  const initialSubDistricts = getSubDistricts(initialDistrict);
  const initialSubDistrict =
    currentUser.subDistrict && initialSubDistricts.includes(currentUser.subDistrict)
      ? currentUser.subDistrict
      : initialSubDistricts[0];

  const [category, setCategory] = useState<IssueCategory>('Roads & Potholes');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ward, setWard] = useState<CityWard>(initialDistrict);
  const [subDistrict, setSubDistrict] = useState<string>(initialSubDistrict);
  const [address, setAddress] = useState(() => getDistrictAddress(initialDistrict));
  const [coords, setCoords] = useState<{ x: number; y: number }>(() =>
    getDistrictCoordinates(initialDistrict)
  );
  const [priority, setPriority] = useState<IssuePriority>('Routine');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedIssue, setSubmittedIssue] = useState<PublicIssue | null>(null);

  const syncDistrictAddress = (prevDist: CityWard, nextDist: CityWard) => {
    const prevDefault = getDistrictAddress(prevDist);
    if (!address.trim() || address.trim() === prevDefault) {
      setAddress(getDistrictAddress(nextDist));
    }
    if (prevDist !== nextDist) {
      const nextSubs = getSubDistricts(nextDist);
      setSubDistrict(nextSubs[0] ?? nextDist);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a JPEG, PNG, or WebP photo.');
      return;
    }
    try {
      setError(null);
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 6) {
      setError('Please enter a brief headline of at least 6 characters.');
      return;
    }
    if (address.trim().length < 4) {
      setError('Please provide the street address or nearest intersection.');
      return;
    }
    if (description.trim().length < 12) {
      setError('Please describe the problem in at least 12 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createIssue({
        title: title.trim(),
        description: description.trim(),
        category,
        ward,
        subDistrict,
        address: address.trim(),
        coordinates: coords,
        priority,
        photoUrl: photoDataUrl,
      });
      setSubmittedIssue(created);
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h2 id="report-modal-title" className="font-display text-xl font-bold text-slate-900">
              {submittedIssue ? 'Report Filed with Public Works' : 'Report a Local Problem'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {submittedIssue
                ? 'Save your tracking ID below to monitor crew dispatch and resolution.'
                : `Submitting as ${currentUser.name} (${currentUser.role === 'employee' ? 'Municipal Crew' : 'Citizen'})`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Close report form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedIssue ? (
          <div className="p-6 space-y-6">
            <div className="p-5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-emerald-950">
                  Report received and logged on the public ledger
                </p>
                <p className="text-sm text-emerald-900">
                  Tracking ID:{' '}
                  <span className="font-mono font-bold tabular-nums">
                    {submittedIssue.trackingId}
                  </span>{' '}
                  · Routed to {submittedIssue.assignedDepartment}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
              <div className="font-semibold text-slate-900">{submittedIssue.title}</div>
              <div className="text-slate-600">
                {submittedIssue.address} ·{' '}
                {submittedIssue.subDistrict ? `${submittedIssue.subDistrict}, ` : ''}
                {submittedIssue.ward}
              </div>
              <div className="text-xs text-slate-500">
                Status: {submittedIssue.status} · Priority: {submittedIssue.priority}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
              >
                Return to Ledger
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Category Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Problem Category
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ISSUE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-blue-50 border-blue-700 text-blue-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Title */}
            <div>
              <label htmlFor="report-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Summary
              </label>
              <input
                id="report-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Waterlogged pothole or faulty streetlight near main junction"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {/* District, Sub-District & Street Address */}
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="report-ward" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tamil Nadu District
                  </label>
                  <select
                    id="report-ward"
                    value={ward}
                    onChange={(e) => {
                      const nextDist = e.target.value as CityWard;
                      syncDistrictAddress(ward, nextDist);
                      setWard(nextDist);
                      setCoords(getDistrictCoordinates(nextDist));
                    }}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  >
                    {CITY_WARDS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="report-subdistrict" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Sub-District (Taluk)
                  </label>
                  <select
                    id="report-subdistrict"
                    value={subDistrict}
                    onChange={(e) => setSubDistrict(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                  >
                    {getSubDistricts(ward).map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="report-address" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  District &amp; Street Address
                </label>
                <input
                  id="report-address"
                  type="text"
                  required
                  maxLength={180}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={`e.g., ${getDistrictLandmark(ward)}`}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-start gap-2 text-slate-700 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900">
                      {ward} District Address (PIN {DISTRICT_ADDRESSES[ward].pincode}):
                    </span>{' '}
                    <span className="text-slate-600">{getDistrictAddress(ward)}</span>
                  </div>
                </div>
                {address.trim() !== getDistrictAddress(ward) && (
                  <button
                    type="button"
                    onClick={() => setAddress(getDistrictAddress(ward))}
                    className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Use district address
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Pin Drop */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pin Exact Location on Tamil Nadu Map
              </span>
              <DistrictMap
                issues={[]}
                mode="pick"
                pickedCoords={coords}
                selectedDistrict={ward}
                onPickCoords={(newCoords, inferredDistrict) => {
                  setCoords(newCoords);
                  syncDistrictAddress(ward, inferredDistrict);
                  setWard(inferredDistrict);
                }}
              />
            </div>

            {/* Description */}
            <div>
              <label htmlFor="report-desc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Detailed Description
              </label>
              <textarea
                id="report-desc"
                required
                rows={3}
                maxLength={1500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe size, visibility, or hazard to pedestrians and traffic..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {/* Severity / Impact */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                Severity &amp; Public Safety Impact
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Routine', 'Elevated', 'Safety Hazard'] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-center transition-colors cursor-pointer ${
                      priority === level
                        ? level === 'Safety Hazard'
                          ? 'bg-red-50 border-red-700 text-red-800 font-semibold'
                          : 'bg-blue-50 border-blue-700 text-blue-800 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Upload */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Inspection Photo (Optional)
              </span>
              {photoDataUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                  <img
                    src={photoDataUrl}
                    alt="Uploaded inspection preview"
                    className="w-full max-h-52 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl(null)}
                    className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-white/95 text-slate-800 border border-slate-200 rounded-lg hover:bg-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2.5 px-4 py-4 border border-dashed border-slate-300 rounded-xl bg-slate-50 hover:bg-slate-100/80 text-xs font-medium text-slate-600 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>Upload a photo from your device (automatically resized)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Submitting Report...' : 'Submit Problem Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
