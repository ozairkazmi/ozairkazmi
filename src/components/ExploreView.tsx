import React, { useMemo, useState } from 'react';
import { Compass, Hash, Search, Users, X } from 'lucide-react';
import { toggleFollowUser } from '../lib/orbitService';
import type { Community, PostItem, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';
import { PostCard } from './PostCard';

interface ExploreViewProps {
  currentUser: PublicUserProfile;
  users: PublicUserProfile[];
  posts: PostItem[];
  communities: Community[];
  followingIds: string[];
  bookmarkedIds: string[];
  blockedIds: string[];
  initialQuery?: string;
  onClearInitialQuery?: () => void;
  onOpenProfile: (uid: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onRefresh: () => Promise<void>;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  currentUser,
  users,
  posts,
  communities,
  followingIds,
  bookmarkedIds,
  blockedIds,
  initialQuery = '',
  onClearInitialQuery,
  onOpenProfile,
  onOpenCommunity,
  onRefresh,
}) => {
  const [queryText, setQueryText] = useState(initialQuery);
  const [tab, setTab] = useState<'all' | 'people' | 'media' | 'circles'>('all');
  const [busyFollowUid, setBusyFollowUid] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialQuery) {
      setQueryText(initialQuery);
    }
  }, [initialQuery]);

  const blockedSet = new Set(blockedIds);
  const cleanSearch = queryText.trim().toLowerCase().replace(/^#/, '').replace(/^@/, '');

  const visibleUsers = useMemo(
    () =>
      users.filter((u) => {
        if (u.uid === currentUser.uid || blockedSet.has(u.uid)) return false;
        if (!cleanSearch) return true;
        return (
          u.usernameLower.includes(cleanSearch) ||
          u.displayName.toLowerCase().includes(cleanSearch) ||
          u.interests.some((i) => i.toLowerCase().includes(cleanSearch))
        );
      }),
    [users, currentUser.uid, blockedIds, cleanSearch]
  );

  const visiblePosts = useMemo(
    () =>
      posts.filter((p) => {
        if (blockedSet.has(p.authorId)) return false;
        if (!cleanSearch) return true;
        return (
          p.content.toLowerCase().includes(cleanSearch) ||
          p.authorUsername.toLowerCase().includes(cleanSearch) ||
          p.authorDisplayName.toLowerCase().includes(cleanSearch) ||
          p.hashtags.some((h) => h.toLowerCase().includes(cleanSearch))
        );
      }),
    [posts, blockedIds, cleanSearch]
  );

  const mediaPosts = useMemo(
    () => visiblePosts.filter((p) => p.mediaUrl && p.mediaType !== 'none'),
    [visiblePosts]
  );

  const visibleCommunities = useMemo(
    () =>
      communities.filter((c) => {
        if (!cleanSearch) return true;
        return (
          c.nameLower.includes(cleanSearch) ||
          c.description.toLowerCase().includes(cleanSearch) ||
          c.topics.some((t) => t.toLowerCase().includes(cleanSearch))
        );
      }),
    [communities, cleanSearch]
  );

  const trendingTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      for (const h of p.hashtags) {
        counts.set(h, (counts.get(h) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [posts]);

  const handleToggleFollow = async (targetUid: string) => {
    setBusyFollowUid(targetUid);
    try {
      const isFollowing = followingIds.includes(targetUid);
      await toggleFollowUser(currentUser, targetUid, isFollowing);
      await onRefresh();
    } finally {
      setBusyFollowUid(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Global Search Header */}
      <div className="bg-white border border-[#EAE7EF] rounded-2xl p-5">
        <h1 className="font-display text-xl font-bold text-[#17151D] mb-1">Explore ORBIT</h1>
        <p className="text-xs text-[#777381] mb-4">
          Search real people, posts, hashtags, and Gravity Circles across the network.
        </p>

        <div className="relative">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777381]" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              if (!e.target.value && onClearInitialQuery) onClearInitialQuery();
            }}
            placeholder="Search @username, full name, #hashtag, or Gravity Circle..."
            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-[#EAE7EF] bg-[#F8F7FB] text-sm text-[#17151D] placeholder:text-[#777381] focus:bg-white focus:outline-none focus:border-[#7251C7]"
          />
          {queryText && (
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                onClearInitialQuery?.();
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777381] hover:text-[#17151D]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Trending Hashtags from real posts */}
        {trendingTags.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#777381] inline-flex items-center gap-1">
              <Hash size={13} />
              Active topics:
            </span>
            {trendingTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setQueryText(`#${tag}`)}
                className="text-[#7251C7] hover:underline font-medium"
              >
                #{tag} <span className="text-[#777381] font-normal tabular-nums">({count})</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center gap-1 p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl w-fit">
          {(['all', 'people', 'media', 'circles'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap ${
                tab === item ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381] hover:text-[#17151D]'
              }`}
            >
              {item === 'circles' ? 'Gravity Circles' : item}
            </button>
          ))}
        </div>
      </div>

      {/* People Discovery */}
      {(tab === 'all' || tab === 'people') && (
        <section className="bg-white border border-[#EAE7EF] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#17151D]">People on ORBIT</h2>
            <span className="text-xs text-[#777381] tabular-nums">{visibleUsers.length}</span>
          </div>

          {visibleUsers.length === 0 ? (
            <p className="text-sm text-[#777381] py-4">
              {cleanSearch
                ? 'No registered accounts match that search.'
                : 'No other registered members yet. Invite friends to join ORBIT.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleUsers.slice(0, tab === 'people' ? 30 : 6).map((person) => {
                const isFollowing = followingIds.includes(person.uid);
                return (
                  <div
                    key={person.uid}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#EAE7EF] hover:bg-[#F8F7FB]/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.uid)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      <OrbitAvatar src={person.avatarUrl} name={person.displayName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#17151D] truncate">
                          {person.displayName}
                        </p>
                        <p className="text-xs text-[#777381] truncate">@{person.username}</p>
                        {person.bio && (
                          <p className="text-xs text-[#777381] truncate mt-0.5">{person.bio}</p>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={busyFollowUid === person.uid}
                      onClick={() => void handleToggleFollow(person.uid)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-medium shrink-0 transition-colors ${
                        isFollowing
                          ? 'border border-[#EAE7EF] bg-white text-[#17151D] hover:bg-[#F8F7FB]'
                          : 'bg-[#7251C7] text-white hover:bg-[#5F41AF]'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Gravity Circles Discovery */}
      {(tab === 'all' || tab === 'circles') && (
        <section className="bg-white border border-[#EAE7EF] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#17151D]">Gravity Circles</h2>
            <span className="text-xs text-[#777381] tabular-nums">{visibleCommunities.length}</span>
          </div>

          {visibleCommunities.length === 0 ? (
            <p className="text-sm text-[#777381] py-4">
              {cleanSearch
                ? 'No Gravity Circles match that query.'
                : 'No Gravity Circles created yet. Create the first one in Gravity Circles.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {visibleCommunities.slice(0, tab === 'circles' ? 30 : 4).map((circle) => (
                <button
                  key={circle.id}
                  type="button"
                  onClick={() => onOpenCommunity(circle.id)}
                  className="text-left p-4 rounded-xl border border-[#EAE7EF] hover:border-[#7251C7]/50 hover:bg-[#F8F7FB]/60 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="font-display text-sm font-semibold text-[#17151D] truncate">
                      {circle.name}
                    </h3>
                    <span className="text-[11px] text-[#777381] capitalize shrink-0">
                      {circle.privacy}
                    </span>
                  </div>
                  <p className="text-xs text-[#777381] line-clamp-2 mb-2.5">{circle.description}</p>
                  <div className="flex items-center gap-2 text-[11px] text-[#777381] tabular-nums">
                    <Users size={12} />
                    <span>{circle.membersCount} members</span>
                    <span aria-hidden="true">·</span>
                    <span>{circle.postsCount} posts</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Media Discovery Grid */}
      {(tab === 'all' || tab === 'media') && (
        <section className="bg-white border border-[#EAE7EF] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#17151D]">Media discovery</h2>
            <span className="text-xs text-[#777381] tabular-nums">{mediaPosts.length}</span>
          </div>

          {mediaPosts.length === 0 ? (
            <div className="py-8 text-center">
              <Compass size={26} className="text-[#777381] mx-auto mb-2" />
              <p className="text-sm text-[#777381]">
                Photos and videos shared across public posts will appear in this grid.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {mediaPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onOpenProfile(post.authorId)}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-[#EAE7EF] bg-[#F8F7FB]"
                >
                  {post.mediaType === 'video' ? (
                    <video src={post.mediaUrl} className="w-full h-full object-cover" />
                  ) : (
                    <img
                      src={post.mediaUrl}
                      alt={post.content || 'Discovery media'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity text-left">
                    <p className="text-[11px] font-medium text-white truncate">
                      @{post.authorUsername}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Matching Discussions */}
      {tab === 'all' && visiblePosts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-base font-semibold text-[#17151D] px-1">
            {cleanSearch ? 'Matching discussions' : 'Recent discussions'}
          </h2>
          {visiblePosts.slice(0, 10).map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              isBookmarked={bookmarkedIds.includes(post.id)}
              onOpenProfile={onOpenProfile}
              onOpenCommunity={onOpenCommunity}
              onSelectHashtag={(tag) => setQueryText(`#${tag}`)}
              onChanged={onRefresh}
            />
          ))}
        </section>
      )}
    </div>
  );
};
