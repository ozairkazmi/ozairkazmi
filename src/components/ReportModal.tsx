import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { submitSafetyReport } from '../lib/orbitService';

interface ReportModalProps {
  reporterId: string;
  targetType: 'post' | 'user' | 'community' | 'message';
  targetId: string;
  targetLabel: string;
  onClose: () => void;
}

const REPORT_REASONS = [
  'Spam or misleading activity',
  'Harassment or hate speech',
  'Impersonation or fake identity',
  'Non-consensual or inappropriate media',
  'Privacy violation',
  'Other safety concern',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  reporterId,
  targetType,
  targetId,
  targetLabel,
  onClose,
}) => {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await submitSafetyReport({
        reporterId,
        targetType,
        targetId,
        reason,
        details,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE7EF]">
          <div className="flex items-center gap-2">
            <Flag size={16} className="text-[#7251C7]" />
            <h3 className="font-display text-base font-semibold text-[#17151D]">
              Report {targetType}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
          >
            <X size={18} />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center">
            <p className="font-display text-base font-semibold text-[#17151D] mb-1.5">
              Report submitted
            </p>
            <p className="text-xs text-[#777381] mb-5 leading-relaxed">
              Thank you for helping keep ORBIT safe. Your report for {targetLabel} has been recorded for review.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <p className="text-xs text-[#777381]">
              Reporting <span className="font-medium text-[#17151D]">{targetLabel}</span>
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-2">
              {REPORT_REASONS.map((item) => (
                <label
                  key={item}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    reason === item
                      ? 'border-[#7251C7] bg-[#EEE8FC]/60 text-[#17151D] font-medium'
                      : 'border-[#EAE7EF] text-[#17151D] hover:bg-[#F8F7FB]'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="accent-[#7251C7]"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#17151D] mb-1.5">
                Additional context <span className="text-[#777381] font-normal">(optional)</span>
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share any specific details..."
                className="w-full px-3 py-2 rounded-xl border border-[#EAE7EF] text-xs focus:outline-none focus:border-[#7251C7] resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
