import React, { useState } from 'react';
import { sendPasswordResetEmail, signOut } from 'firebase/auth';
import { Ban, KeyRound, Lock, LogOut, ShieldCheck, VolumeX } from 'lucide-react';
import { auth } from '../lib/firebase';
import { toggleBlockUser, toggleMuteUser, updateUserProfile } from '../lib/orbitService';
import type { PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface SettingsViewProps {
  currentUser: PublicUserProfile;
  allUsers: PublicUserProfile[];
  blockedIds: string[];
  mutedIds: string[];
  userEmail: string;
  onEditProfile: () => void;
  onRefresh: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  allUsers,
  blockedIds,
  mutedIds,
  userEmail,
  onEditProfile,
  onRefresh,
}) => {
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const userMap = new Map(allUsers.map((u) => [u.uid, u]));
  const blockedUsers = blockedIds
    .map((id) => userMap.get(id))
    .filter((u): u is PublicUserProfile => Boolean(u));
  const mutedUsers = mutedIds
    .map((id) => userMap.get(id))
    .filter((u): u is PublicUserProfile => Boolean(u));

  const handleTogglePrivate = async (nextPrivate: boolean) => {
    setSavingPrivacy(true);
    try {
      await updateUserProfile(currentUser.uid, currentUser.usernameLower, {
        displayName: currentUser.displayName,
        username: currentUser.username,
        bio: currentUser.bio,
        avatarUrl: currentUser.avatarUrl,
        coverUrl: currentUser.coverUrl,
        location: currentUser.location,
        website: currentUser.website,
        interests: currentUser.interests,
        isPrivate: nextPrivate,
        profileCompleted: currentUser.profileCompleted,
      });
      await onRefresh();
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!userEmail) return;
    await sendPasswordResetEmail(auth, userEmail);
    setResetSent(true);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EAE7EF] rounded-2xl p-6">
        <h1 className="font-display text-xl font-bold text-[#17151D] mb-1">Settings & Safety</h1>
        <p className="text-xs text-[#777381] mb-6">
          Manage account privacy, blocked or muted accounts, and security controls.
        </p>

        {/* Account Privacy */}
        <div className="py-4 border-t border-[#EAE7EF] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock size={18} className="text-[#7251C7] mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#17151D]">Private account</h2>
              <p className="text-xs text-[#777381]">
                When private, only approved followers can view your personal posts.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={savingPrivacy}
            onClick={() => void handleTogglePrivate(!currentUser.isPrivate)}
            className={`px-4 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              currentUser.isPrivate
                ? 'bg-[#7251C7] border-[#7251C7] text-white'
                : 'bg-white border-[#EAE7EF] text-[#17151D] hover:bg-[#F8F7FB]'
            }`}
          >
            {currentUser.isPrivate ? 'Private: On' : 'Public'}
          </button>
        </div>

        {/* Profile Details */}
        <div className="py-4 border-t border-[#EAE7EF] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck size={18} className="text-[#7251C7] mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#17151D]">Profile & Date of Birth Privacy</h2>
              <p className="text-xs text-[#777381]">
                Signed in as {userEmail || `@${currentUser.username}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEditProfile}
            className="px-4 py-1.5 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
          >
            Edit profile
          </button>
        </div>

        {/* Password Reset */}
        <div className="py-4 border-t border-[#EAE7EF] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <KeyRound size={18} className="text-[#7251C7] mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-[#17151D]">Password recovery</h2>
              <p className="text-xs text-[#777381]">
                {resetSent
                  ? 'A password reset link has been sent to your email.'
                  : 'Send a secure password reset email to your account address.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSendPasswordReset()}
            className="px-4 py-1.5 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
          >
            {resetSent ? 'Email sent' : 'Send reset email'}
          </button>
        </div>

        {/* Sign Out */}
        <div className="pt-4 border-t border-[#EAE7EF] flex justify-end">
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut size={15} />
            Sign out of ORBIT
          </button>
        </div>
      </div>

      {/* Blocked Accounts */}
      <div className="bg-white border border-[#EAE7EF] rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <Ban size={16} className="text-[#7251C7]" />
          <h2 className="font-display text-base font-semibold text-[#17151D]">
            Blocked accounts ({blockedUsers.length})
          </h2>
        </div>
        {blockedUsers.length === 0 ? (
          <p className="text-xs text-[#777381]">You have not blocked any accounts.</p>
        ) : (
          <div className="divide-y divide-[#EAE7EF]">
            {blockedUsers.map((u) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <OrbitAvatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-[#17151D]">{u.displayName}</p>
                    <p className="text-xs text-[#777381]">@{u.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await toggleBlockUser(currentUser.uid, u.uid, true);
                    await onRefresh();
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Muted Accounts */}
      <div className="bg-white border border-[#EAE7EF] rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <VolumeX size={16} className="text-[#7251C7]" />
          <h2 className="font-display text-base font-semibold text-[#17151D]">
            Muted accounts ({mutedUsers.length})
          </h2>
        </div>
        {mutedUsers.length === 0 ? (
          <p className="text-xs text-[#777381]">You have not muted any accounts.</p>
        ) : (
          <div className="divide-y divide-[#EAE7EF]">
            {mutedUsers.map((u) => (
              <div key={u.uid} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <OrbitAvatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-[#17151D]">{u.displayName}</p>
                    <p className="text-xs text-[#777381]">@{u.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await toggleMuteUser(currentUser.uid, u.uid, true);
                    await onRefresh();
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                >
                  Unmute
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
