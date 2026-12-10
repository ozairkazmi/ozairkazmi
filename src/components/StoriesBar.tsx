import React, { useState } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { uploadMediaFile } from '../lib/media';
import { createStory, deleteStory, formatRelativeTime } from '../lib/orbitService';
import type { PublicUserProfile, StoryItem } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface StoriesBarProps {
  currentUser: PublicUserProfile;
  stories: StoryItem[];
  followingIds: string[];
  onRefreshStories: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  currentUser,
  stories,
  followingIds,
  onRefreshStories,
  onOpenProfile,
}) => {
  const [showUpload, setShowUpload] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Only show stories from currentUser or followed accounts, active (not expired)
  const nowMs = Date.now();
  const visibleStories = stories.filter(
    (s) =>
      (!s.expiresAt || s.expiresAt.toMillis() > nowMs) &&
      (s.authorId === currentUser.uid || followingIds.includes(s.authorId))
  );

  // Group by author keeping order (self first, then followed)
  const groupedAuthors: Array<{ authorId: string; authorName: string; avatarUrl: string; items: StoryItem[] }> = [];
  const seen = new Map<string, number>();

  for (const st of visibleStories) {
    const existingIdx = seen.get(st.authorId);
    if (existingIdx !== undefined) {
      groupedAuthors[existingIdx].items.push(st);
    } else {
      seen.set(st.authorId, groupedAuthors.length);
      groupedAuthors.push({
        authorId: st.authorId,
        authorName: st.authorDisplayName,
        avatarUrl: st.authorAvatarUrl,
        items: [st],
      });
    }
  }

  groupedAuthors.sort((a, b) => {
    if (a.authorId === currentUser.uid) return -1;
    if (b.authorId === currentUser.uid) return 1;
    return 0;
  });

  const flatStories = groupedAuthors.flatMap((g) => g.items);
  const activeStory = viewerIndex !== null ? flatStories[viewerIndex] : null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const res = await uploadMediaFile(file, 'stories');
      setMediaUrl(res.url);
      setMediaType(res.mediaType === 'video' ? 'video' : 'image');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload story media.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaUrl) {
      setError('Please upload an image or short video.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await createStory({
        author: currentUser,
        mediaUrl,
        mediaType,
        caption,
      });
      setCaption('');
      setMediaUrl('');
      setShowUpload(false);
      await onRefreshStories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish story.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurrentStory = async (storyId: string) => {
    await deleteStory(storyId);
    setViewerIndex(null);
    await onRefreshStories();
  };

  return (
    <>
      <div className="bg-white border border-[#EAE7EF] rounded-2xl px-4 py-3.5 mb-5">
        <div className="flex items-center gap-4 overflow-x-auto pb-1">
          {/* Add Story Button */}
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 group min-w-[64px]"
          >
            <div className="relative">
              <OrbitAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#7251C7] text-white border-2 border-white flex items-center justify-center">
                <Plus size={12} strokeWidth={2.5} />
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#17151D] group-hover:text-[#7251C7] truncate max-w-[68px]">
              Add story
            </span>
          </button>

          {groupedAuthors.length === 0 ? (
            <div className="text-xs text-[#777381] pl-1">
              Active 24-hour stories from people you follow appear here.
            </div>
          ) : (
            groupedAuthors.map((group) => {
              const firstIndex = flatStories.findIndex((s) => s.id === group.items[0].id);
              return (
                <button
                  key={group.authorId}
                  type="button"
                  onClick={() => setViewerIndex(firstIndex >= 0 ? firstIndex : 0)}
                  className="flex flex-col items-center gap-1.5 shrink-0 group min-w-[64px]"
                >
                  <OrbitAvatar
                    src={group.avatarUrl}
                    name={group.authorName}
                    size="md"
                    hasStory
                  />
                  <span className="text-[11px] font-medium text-[#17151D] group-hover:text-[#7251C7] truncate max-w-[68px]">
                    {group.authorId === currentUser.uid ? 'Your story' : group.authorName.split(' ')[0]}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Upload Story Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE7EF]">
              <h3 className="font-display text-base font-semibold text-[#17151D]">
                Share an ORBIT Story
              </h3>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePublishStory} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              {mediaUrl ? (
                <div className="relative rounded-xl overflow-hidden border border-[#EAE7EF] bg-[#F8F7FB] max-h-72 flex items-center justify-center">
                  {mediaType === 'video' ? (
                    <video src={mediaUrl} controls className="max-h-72 w-full object-contain" />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Story preview"
                      referrerPolicy="no-referrer"
                      className="max-h-72 w-full object-contain"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setMediaUrl('')}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#EAE7EF] rounded-xl p-8 bg-[#F8F7FB] cursor-pointer hover:border-[#7251C7] transition-colors">
                  <Upload size={22} className="text-[#7251C7] mb-2" />
                  <span className="text-xs font-medium text-[#17151D]">
                    {uploading ? 'Uploading media...' : 'Upload photo or short video'}
                  </span>
                  <span className="text-[11px] text-[#777381] mt-1">
                    Expires automatically after 24 hours
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}

              <div>
                <input
                  type="text"
                  maxLength={240}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Add an optional caption..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading || !mediaUrl}
                  className="px-5 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-60"
                >
                  {saving ? 'Publishing...' : 'Publish story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && viewerIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-[#17151D] rounded-2xl overflow-hidden border border-white/10">
            <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/75 to-transparent">
              <div className="flex gap-1 mb-3">
                {flatStories.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`h-0.5 flex-1 rounded-full ${
                      idx <= viewerIndex ? 'bg-white' : 'bg-white/30'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setViewerIndex(null);
                    onOpenProfile(activeStory.authorId);
                  }}
                  className="flex items-center gap-2.5 text-left"
                >
                  <OrbitAvatar
                    src={activeStory.authorAvatarUrl}
                    name={activeStory.authorDisplayName}
                    size="sm"
                  />
                  <div>
                    <p className="text-xs font-semibold text-white">{activeStory.authorDisplayName}</p>
                    <p className="text-[11px] text-white/70">
                      @{activeStory.authorUsername} · {formatRelativeTime(activeStory.createdAt)}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1.5">
                  {activeStory.authorId === currentUser.uid && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCurrentStory(activeStory.id)}
                      aria-label="Delete story"
                      className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewerIndex(null)}
                    aria-label="Close story"
                    className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="aspect-[9/14] max-h-[78vh] w-full flex items-center justify-center bg-black">
              {activeStory.mediaType === 'video' ? (
                <video
                  src={activeStory.mediaUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || 'ORBIT Story'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {activeStory.caption && (
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                <p className="text-sm text-white leading-relaxed">{activeStory.caption}</p>
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-2.5 bg-[#17151D] border-t border-white/10">
              <button
                type="button"
                disabled={viewerIndex === 0}
                onClick={() => setViewerIndex((i) => (i !== null && i > 0 ? i - 1 : 0))}
                className="text-xs text-white/80 hover:text-white disabled:opacity-30 px-2 py-1"
              >
                Previous
              </button>
              <span className="text-[11px] text-white/60 tabular-nums">
                {viewerIndex + 1} / {flatStories.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (viewerIndex + 1 < flatStories.length) {
                    setViewerIndex(viewerIndex + 1);
                  } else {
                    setViewerIndex(null);
                  }
                }}
                className="text-xs text-white/80 hover:text-white px-2 py-1"
              >
                {viewerIndex + 1 < flatStories.length ? 'Next' : 'Finish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
