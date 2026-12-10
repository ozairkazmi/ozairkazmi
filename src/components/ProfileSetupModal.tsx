import React, { useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Camera, Check, Eye, Globe, MapPin, Plus, X } from 'lucide-react';
import { uploadMediaFile } from '../lib/media';
import {
  checkUsernameAvailable,
  createUserProfileAndAccount,
  getPrivateAccount,
  normalizeUsername,
  updateUserProfile,
} from '../lib/orbitService';
import type { PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

const SUGGESTED_INTERESTS = [
  'Photography',
  'Design',
  'Technology',
  'Music',
  'Architecture',
  'Literature',
  'Film',
  'Travel',
  'Cooking',
  'Science',
  'Fitness',
  'Startups',
];

interface ProfileSetupModalProps {
  firebaseUser: FirebaseUser;
  existingProfile: PublicUserProfile | null;
  signupDraft?: { fullName: string; username: string } | null;
  isFirstTimeSetup: boolean;
  onComplete: (profile: PublicUserProfile) => void;
  onClose?: () => void;
}

export const ProfileSetupModal: React.FC<ProfileSetupModalProps> = ({
  firebaseUser,
  existingProfile,
  signupDraft,
  isFirstTimeSetup,
  onComplete,
  onClose,
}) => {
  const defaultUsername =
    existingProfile?.username ||
    signupDraft?.username ||
    normalizeUsername((firebaseUser.email || '').split('@')[0] || `user_${firebaseUser.uid.slice(0, 6)}`);

  const [displayName, setDisplayName] = useState(
    existingProfile?.displayName || signupDraft?.fullName || firebaseUser.displayName || ''
  );
  const [username, setUsername] = useState(defaultUsername);
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [location, setLocation] = useState(existingProfile?.location || '');
  const [website, setWebsite] = useState(existingProfile?.website || '');
  const [avatarUrl, setAvatarUrl] = useState(existingProfile?.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(existingProfile?.coverUrl || '');
  const [interests, setInterests] = useState<string[]>(existingProfile?.interests || []);
  const [customInterest, setCustomInterest] = useState('');
  const [isPrivate, setIsPrivate] = useState(existingProfile?.isPrivate || false);
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [showDateOfBirth, setShowDateOfBirth] = useState(false);

  const [previewMode, setPreviewMode] = useState(false);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (existingProfile) {
      void getPrivateAccount(existingProfile.uid).then((priv) => {
        if (priv) {
          setDateOfBirth(priv.dateOfBirth || '');
          setShowDateOfBirth(Boolean(priv.showDateOfBirth));
        }
      });
    }
  }, [existingProfile]);

  useEffect(() => {
    const clean = normalizeUsername(username).toLowerCase();
    if (clean.length < 3) {
      setUsernameAvailable(false);
      return;
    }
    const timer = setTimeout(() => {
      void checkUsernameAvailable(clean, firebaseUser.uid)
        .then(setUsernameAvailable)
        .catch(() => setUsernameAvailable(null));
    }, 300);
    return () => clearTimeout(timer);
  }, [username, firebaseUser.uid]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setError('');
    try {
      const { url } = await uploadMediaFile(file, 'avatars');
      setAvatarUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError('');
    try {
      const { url } = await uploadMediaFile(file, 'covers');
      setCoverUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload cover photo.');
    } finally {
      setUploadingCover(false);
    }
  };

  const toggleInterest = (topic: string) => {
    setInterests((prev) => {
      if (prev.includes(topic)) return prev.filter((item) => item !== topic);
      if (prev.length >= 10) return prev;
      return [...prev, topic];
    });
  };

  const addCustomInterest = () => {
    const clean = customInterest.trim().slice(0, 28);
    if (!clean || interests.includes(clean) || interests.length >= 10) return;
    setInterests((prev) => [...prev, clean]);
    setCustomInterest('');
  };

  const handleSave = async (skipOptional = false) => {
    setError('');
    const cleanUsername = normalizeUsername(username);
    const cleanDisplayName = displayName.trim() || cleanUsername;
    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (usernameAvailable === false) {
      setError('That username is already taken. Please choose another.');
      return;
    }

    setSaving(true);
    try {
      let saved: PublicUserProfile;
      if (!existingProfile) {
        saved = await createUserProfileAndAccount({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: cleanDisplayName,
          username: cleanUsername,
          bio: skipOptional ? '' : bio,
          avatarUrl: skipOptional ? '' : avatarUrl,
          coverUrl: skipOptional ? '' : coverUrl,
          location: skipOptional ? '' : location,
          website: skipOptional ? '' : website,
          interests: skipOptional ? [] : interests,
          dateOfBirth: skipOptional ? '' : dateOfBirth,
          showDateOfBirth: skipOptional ? false : showDateOfBirth,
          isPrivate,
          profileCompleted: !skipOptional,
        });
      } else {
        saved = await updateUserProfile(existingProfile.uid, existingProfile.usernameLower, {
          displayName: cleanDisplayName,
          username: cleanUsername,
          bio,
          avatarUrl,
          coverUrl,
          location,
          website,
          interests,
          isPrivate,
          profileCompleted: true,
          dateOfBirth,
          showDateOfBirth,
          email: firebaseUser.email || '',
        });
      }
      onComplete(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-2xl my-6 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7EF]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#17151D]">
              {isFirstTimeSetup ? 'Set up your ORBIT profile' : 'Edit profile'}
            </h2>
            <p className="text-xs text-[#777381]">
              {isFirstTimeSetup
                ? 'Introduce yourself to the community, or skip optional details for later.'
                : 'Update your public identity, cover photo, and interests.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
            >
              <Eye size={14} />
              {previewMode ? 'Edit fields' : 'Preview'}
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-2 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {previewMode ? (
          <div className="p-6">
            <div className="border border-[#EAE7EF] rounded-2xl overflow-hidden bg-white">
              <div className="h-36 bg-[#F8F7FB] relative">
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt="Cover preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="px-6 pb-6">
                <div className="-mt-12 mb-3">
                  <OrbitAvatar src={avatarUrl} name={displayName || username} size="xl" orbitRing />
                </div>
                <h3 className="font-display text-xl font-bold text-[#17151D]">
                  {displayName || 'Your Name'}
                </h3>
                <p className="text-sm text-[#777381] mb-3">@{username || 'username'}</p>
                {bio ? (
                  <p className="text-sm text-[#17151D] leading-relaxed mb-3">{bio}</p>
                ) : (
                  <p className="text-sm text-[#777381] italic mb-3">No biography added yet.</p>
                )}
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#777381]">
                  {location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={13} />
                      {location}
                    </span>
                  )}
                  {website && (
                    <span className="inline-flex items-center gap-1 text-[#7251C7]">
                      <Globe size={13} />
                      {website}
                    </span>
                  )}
                </div>
                {interests.length > 0 && (
                  <p className="mt-3 text-xs text-[#777381]">
                    Interests: <span className="text-[#17151D]">{interests.join(' · ')}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Cover & Avatar Uploads */}
            <div>
              <div className="relative h-32 rounded-xl bg-[#F8F7FB] border border-[#EAE7EF] overflow-hidden">
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt="Cover"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <label className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 border border-[#EAE7EF] text-xs font-medium text-[#17151D] cursor-pointer hover:bg-[#F8F7FB]">
                  <Camera size={14} />
                  {uploadingCover ? 'Uploading...' : coverUrl ? 'Change cover' : 'Upload cover'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex items-end gap-4 -mt-9 px-4">
                <OrbitAvatar src={avatarUrl} name={displayName || username} size="xl" orbitRing />
                <label className="mb-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE7EF] bg-white text-xs font-medium text-[#17151D] cursor-pointer hover:bg-[#F8F7FB]">
                  <Camera size={14} />
                  {uploadingAvatar ? 'Uploading...' : avatarUrl ? 'Change photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="mb-1 text-xs text-[#777381] hover:text-[#17151D]"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1.5">Display name</label>
                <input
                  type="text"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-[#17151D]">Username</label>
                  {username.length >= 3 && usernameAvailable !== null && (
                    <span
                      className={`text-[11px] font-medium ${
                        usernameAvailable ? 'text-emerald-600' : 'text-red-600'
                      }`}
                    >
                      {usernameAvailable ? 'Available' : 'Taken'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#777381]">@</span>
                  <input
                    type="text"
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="username"
                    className="w-full pl-8 pr-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-[#17151D]">Biography</label>
                <span className="text-[11px] text-[#777381] tabular-nums">{bio.length}/320</span>
              </div>
              <textarea
                rows={3}
                maxLength={320}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people what brings you into their Orbit..."
                className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7] resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1.5">
                  Location <span className="text-[#777381] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City, Country"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1.5">
                  Website <span className="text-[#777381] font-normal">(optional)</span>
                </label>
                <input
                  type="url"
                  maxLength={200}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://yoursite.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
              </div>
            </div>

            {/* Interests */}
            <div>
              <label className="block text-xs font-medium text-[#17151D] mb-2">
                Interests <span className="text-[#777381] font-normal">(up to 10)</span>
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                {SUGGESTED_INTERESTS.map((topic) => {
                  const selected = interests.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleInterest(topic)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-[#EEE8FC] border-[#7251C7] text-[#7251C7]'
                          : 'bg-white border-[#EAE7EF] text-[#777381] hover:text-[#17151D]'
                      }`}
                    >
                      {topic}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={28}
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomInterest();
                    }
                  }}
                  placeholder="Add custom interest..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-xs focus:outline-none focus:border-[#7251C7]"
                />
                <button
                  type="button"
                  onClick={addCustomInterest}
                  className="px-3 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB] inline-flex items-center gap-1"
                >
                  <Plus size={14} />
                  Add
                </button>
              </div>
            </div>

            {/* Optional Date of Birth & Account Privacy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EAE7EF]">
              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1.5">
                  Date of birth <span className="text-[#777381] font-normal">(optional, private by default)</span>
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
                <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#777381] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDateOfBirth}
                    onChange={(e) => setShowDateOfBirth(e.target.checked)}
                    className="rounded border-[#EAE7EF] text-[#7251C7]"
                  />
                  Show birthday on my profile
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1.5">Account visibility</label>
                <div className="flex p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                      !isPrivate ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                    }`}
                  >
                    Public
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                      isPrivate ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                    }`}
                  >
                    Private
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-[#777381]">
                  {isPrivate
                    ? 'Only followers can see your personal posts.'
                    : 'Anyone on ORBIT can view your public posts.'}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between px-6 py-4 bg-[#F8F7FB] border-t border-[#EAE7EF]">
          {isFirstTimeSetup && !existingProfile ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="text-xs font-medium text-[#777381] hover:text-[#17151D]"
            >
              Skip optional setup for now
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#EAE7EF] bg-white text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={saving || uploadingAvatar || uploadingCover}
              onClick={() => void handleSave(false)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-60 transition-colors"
            >
              <Check size={15} />
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
