import React, { useState } from 'react';
import { Image as ImageIcon, Lock, Globe, Video, X } from 'lucide-react';
import { uploadMediaFile } from '../lib/media';
import { createPost } from '../lib/orbitService';
import type { Community, MediaType, PostVisibility, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface PostComposerProps {
  currentUser: PublicUserProfile;
  joinedCommunities?: Community[];
  fixedCommunity?: Community;
  onPostCreated: () => Promise<void>;
  placeholder?: string;
}

export const PostComposer: React.FC<PostComposerProps> = ({
  currentUser,
  joinedCommunities = [],
  fixedCommunity,
  onPostCreated,
  placeholder = "Share what's in your Orbit...",
}) => {
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('none');
  const [visibility, setVisibility] = useState<PostVisibility>(
    fixedCommunity ? 'community' : currentUser.isPrivate ? 'followers' : 'public'
  );
  const [selectedCommunityId, setSelectedCommunityId] = useState(fixedCommunity?.id || '');
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const res = await uploadMediaFile(file, 'posts');
      setMediaUrl(res.url);
      setMediaType(res.mediaType);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload file.');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !mediaUrl) return;
    setPosting(true);
    setError('');
    try {
      const targetCommunity =
        fixedCommunity || joinedCommunities.find((c) => c.id === selectedCommunityId);
      await createPost({
        author: currentUser,
        content,
        mediaUrl,
        mediaType,
        visibility: targetCommunity ? 'community' : visibility,
        communityId: targetCommunity?.id || '',
        communityName: targetCommunity?.name || '',
      });
      setContent('');
      setMediaUrl('');
      setMediaType('none');
      if (!fixedCommunity) setSelectedCommunityId('');
      await onPostCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <form
      onSubmit={handlePublish}
      className="bg-white border border-[#EAE7EF] rounded-2xl p-4 sm:p-5 mb-5"
    >
      <div className="flex gap-3">
        <OrbitAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="md" />
        <div className="flex-1 min-w-0">
          <textarea
            rows={2}
            maxLength={2000}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={placeholder}
            className="w-full text-sm text-[#17151D] placeholder:text-[#777381] focus:outline-none resize-none leading-relaxed"
          />

          {mediaUrl && (
            <div className="relative mt-3 rounded-xl overflow-hidden border border-[#EAE7EF] bg-[#F8F7FB]">
              {mediaType === 'video' ? (
                <video src={mediaUrl} controls className="max-h-80 w-full object-contain" />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Post attachment"
                  referrerPolicy="no-referrer"
                  className="max-h-80 w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setMediaUrl('');
                  setMediaType('none');
                }}
                aria-label="Remove media"
                className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/65 text-white hover:bg-black/85"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {error && (
            <p className="mt-2 text-xs text-red-600">{error}</p>
          )}

          <div className="mt-3 pt-3 border-t border-[#EAE7EF] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB] cursor-pointer transition-colors">
                <ImageIcon size={16} />
                <span>Photo</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB] cursor-pointer transition-colors">
                <Video size={16} />
                <span>Video</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  onChange={handleUpload}
                  className="hidden"
                />
              </label>

              {!fixedCommunity && (
                <select
                  aria-label="Post audience"
                  value={selectedCommunityId ? `community:${selectedCommunityId}` : visibility}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith('community:')) {
                      setSelectedCommunityId(val.replace('community:', ''));
                      setVisibility('community');
                    } else {
                      setSelectedCommunityId('');
                      setVisibility(val as PostVisibility);
                    }
                  }}
                  className="ml-1 px-2.5 py-1.5 rounded-lg border border-[#EAE7EF] bg-[#F8F7FB] text-xs font-medium text-[#17151D] focus:outline-none focus:border-[#7251C7]"
                >
                  <option value="public">Public</option>
                  <option value="followers">Followers only</option>
                  {joinedCommunities.map((c) => (
                    <option key={c.id} value={`community:${c.id}`}>
                      Circle: {c.name}
                    </option>
                  ))}
                </select>
              )}

              {fixedCommunity && (
                <span className="inline-flex items-center gap-1 text-xs text-[#7251C7] font-medium px-2">
                  {fixedCommunity.privacy === 'private' ? <Lock size={13} /> : <Globe size={13} />}
                  {fixedCommunity.name}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {uploading && <span className="text-xs text-[#777381]">Uploading...</span>}
              <button
                type="submit"
                disabled={posting || uploading || (!content.trim() && !mediaUrl)}
                className="px-4 py-1.5 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {posting ? 'Posting...' : 'Post'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
