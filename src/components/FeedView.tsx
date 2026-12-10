import React, { useState } from 'react';
import { Compass, Sparkles, Users } from 'lucide-react';
import { formatRelativeTime } from '../lib/orbitService';
import type { Community, PostItem, PublicUserProfile, StoryItem } from '../types/orbit';
import { OrbitLogo } from './OrbitLogo';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { StoriesBar } from './StoriesBar';

interface FeedViewProps {
  currentUser: PublicUserProfile;
  posts: PostItem[];
  stories: StoryItem[];
  followingIds: string[];
  joinedCommunities: Community[];
  bookmarkedIds: string[];
  blockedIds: string[];
  mutedIds: string[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onOpenProfile: (uid: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onSelectHashtag: (tag: string) => void;
  onNavigateExplore: () => void;
}

export const FeedView: React.FC<FeedViewProps> = ({
  currentUser,
  posts,
  stories,
  followingIds,
  joinedCommunities,
  bookmarkedIds,
  blockedIds,
  mutedIds,
  loading,
  onRefresh,
  onOpenProfile,
  onOpenCommunity,
  onSelectHashtag,
  onNavigateExplore,
}) => {
  const [tab, setTab] = useState<'all' | 'following' | 'pulse'>('all');
  const [visibleCount, setVisibleCount] = useState(15);

  const joinedCommunityIds = new Set(joinedCommunities.map((c) => c.id));
  const hiddenUserIds = new Set([...blockedIds, ...mutedIds]);

  const cleanPosts = posts.filter((p) => !hiddenUserIds.has(p.authorId));

  const filteredPosts = cleanPosts.filter((p) => {
    if (tab === 'following') {
      return p.authorId === currentUser.uid || followingIds.includes(p.authorId);
    }
    if (tab === 'pulse') {
      return (
        followingIds.includes(p.authorId) ||
        (p.communityId && joinedCommunityIds.has(p.communityId))
      );
    }
    return true;
  });

  const visiblePosts = filteredPosts.slice(0, visibleCount);

  return (
    <div>
      <StoriesBar
        currentUser={currentUser}
        stories={stories}
        followingIds={followingIds}
        onRefreshStories={onRefresh}
        onOpenProfile={onOpenProfile}
      />

      <PostComposer
        currentUser={currentUser}
        joinedCommunities={joinedCommunities}
        onPostCreated={onRefresh}
      />

      {/* Feed Filter Tabs */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1 p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'all' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381] hover:text-[#17151D]'
            }`}
          >
            All updates
          </button>
          <button
            type="button"
            onClick={() => setTab('following')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'following'
                ? 'bg-white text-[#17151D] shadow-xs'
                : 'text-[#777381] hover:text-[#17151D]'
            }`}
          >
            Following
          </button>
          <button
            type="button"
            onClick={() => setTab('pulse')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === 'pulse' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381] hover:text-[#17151D]'
            }`}
          >
            Orbit Pulse
          </button>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          className="text-xs font-medium text-[#7251C7] hover:underline whitespace-nowrap"
        >
          Refresh
        </button>
      </div>

      {/* Orbit Pulse compact activity summary when on Pulse tab */}
      {tab === 'pulse' && filteredPosts.length > 0 && (
        <div className="bg-[#F8F7FB] border border-[#EAE7EF] rounded-2xl p-4 mb-5">
          <div className="flex items-center gap-2 mb-2.5">
            <Sparkles size={15} className="text-[#7251C7]" />
            <h2 className="font-display text-sm font-semibold text-[#17151D]">Orbit Pulse</h2>
          </div>
          <div className="space-y-1.5">
            {filteredPosts.slice(0, 3).map((item) => (
              <div key={`pulse-${item.id}`} className="text-xs text-[#777381] flex items-center justify-between gap-2">
                <span className="truncate">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(item.authorId)}
                    className="font-medium text-[#17151D] hover:text-[#7251C7]"
                  >
                    {item.authorDisplayName}
                  </button>{' '}
                  {item.communityName ? `posted in ${item.communityName}` : 'shared an update'}
                </span>
                <span className="shrink-0 tabular-nums">{formatRelativeTime(item.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white border border-[#EAE7EF] rounded-2xl p-5 animate-pulse">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-full bg-[#F8F7FB]" />
                <div className="space-y-2 flex-1">
                  <div className="h-3 bg-[#F8F7FB] rounded w-1/3" />
                  <div className="h-2.5 bg-[#F8F7FB] rounded w-1/5" />
                </div>
              </div>
              <div className="h-4 bg-[#F8F7FB] rounded w-5/6 mb-2" />
              <div className="h-4 bg-[#F8F7FB] rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : visiblePosts.length === 0 ? (
        <div className="bg-white border border-[#EAE7EF] rounded-2xl p-10 text-center">
          <div className="flex justify-center mb-4">
            <OrbitLogo size={40} />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#17151D] mb-1.5">
            Your Orbit starts here.
          </h2>
          <p className="text-sm text-[#777381] max-w-sm mx-auto mb-6 leading-relaxed">
            {tab === 'following' || tab === 'pulse'
              ? 'Follow people and join Gravity Circles to see their updates in your feed.'
              : 'No posts yet. Share your first update above or explore people and communities on ORBIT.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateExplore}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] transition-colors"
            >
              <Compass size={15} />
              Explore people & circles
            </button>
            {tab !== 'all' && (
              <button
                type="button"
                onClick={() => setTab('all')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
              >
                <Users size={15} />
                View all updates
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              isBookmarked={bookmarkedIds.includes(post.id)}
              onOpenProfile={onOpenProfile}
              onOpenCommunity={onOpenCommunity}
              onSelectHashtag={onSelectHashtag}
              onChanged={onRefresh}
            />
          ))}

          {filteredPosts.length > visibleCount && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 15)}
                className="px-5 py-2 rounded-xl border border-[#EAE7EF] bg-white text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
              >
                Load more updates
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
