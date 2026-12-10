import React, { useEffect, useState } from 'react';
import {
  Ban,
  Bookmark,
  Calendar,
  Check,
  Edit3,
  Flag,
  Globe,
  Lock,
  MapPin,
  MessageCircle,
  Share2,
  VolumeX,
} from 'lucide-react';
import {
  getPrivateAccount,
  listFollowsForUser,
  toggleBlockUser,
  toggleFollowUser,
  toggleMuteUser,
} from '../lib/orbitService';
import type { Community, PostItem, PublicUserProfile } from '../types/orbit';
import { MyOrbitView } from './MyOrbitView';
import { OrbitAvatar } from './OrbitLogo';
import { PostCard } from './PostCard';
import { ReportModal } from './ReportModal';
import { UserListModal } from './UserListModal';

interface ProfileViewProps {
  profile: PublicUserProfile;
  currentUser: PublicUserProfile;
  allUsers: PublicUserProfile[];
  posts: PostItem[];
  communities: Community[];
  bookmarkedIds: string[];
  followingIds: string[];
  blockedIds: string[];
  mutedIds: string[];
  onEditProfile: () => void;
  onMessageUser: (uid: string) => void;
  onOpenProfile: (uid: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onSelectInterest: (topic: string) => void;
  onRefresh: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  currentUser,
  allUsers,
  posts,
  communities,
  bookmarkedIds,
  followingIds,
  blockedIds,
  mutedIds,
  onEditProfile,
  onMessageUser,
  onOpenProfile,
  onOpenCommunity,
  onSelectInterest,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'posts' | 'media' | 'saved' | 'orbit' | 'circles'>('posts');
  const [profileFollows, setProfileFollows] = useState<{ followerIds: string[]; followingIds: string[] }>({
    followerIds: [],
    followingIds: [],
  });
  const [modalListType, setModalListType] = useState<'followers' | 'following' | null>(null);
  const [showReport, setShowReport] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [busyFollow, setBusyFollow] = useState(false);
  const [dobVisible, setDobVisible] = useState('');

  const isOwnProfile = profile.uid === currentUser.uid;
  const isFollowing = followingIds.includes(profile.uid);
  const isBlocked = blockedIds.includes(profile.uid);
  const isMuted = mutedIds.includes(profile.uid);

  useEffect(() => {
    setTab('posts');
    void listFollowsForUser(profile.uid).then(setProfileFollows);
    if (isOwnProfile) {
      void getPrivateAccount(profile.uid).then((priv) => {
        if (priv?.dateOfBirth && priv.showDateOfBirth) {
          setDobVisible(priv.dateOfBirth);
        } else {
          setDobVisible('');
        }
      });
    } else {
      setDobVisible('');
    }
  }, [profile.uid, isOwnProfile]);

  const userPosts = posts.filter((p) => p.authorId === profile.uid);
  const mediaPosts = userPosts.filter((p) => p.mediaUrl && p.mediaType !== 'none');
  const savedPosts = isOwnProfile ? posts.filter((p) => bookmarkedIds.includes(p.id)) : [];
  const profileCircles = communities.filter((c) => c.ownerId === profile.uid);

  const canViewPrivatePosts = !profile.isPrivate || isOwnProfile || isFollowing;

  const userMap = new Map(allUsers.map((u) => [u.uid, u]));
  const followerUsers = profileFollows.followerIds
    .map((id) => userMap.get(id))
    .filter((u): u is PublicUserProfile => Boolean(u));
  const followingUsers = profileFollows.followingIds
    .map((id) => userMap.get(id))
    .filter((u): u is PublicUserProfile => Boolean(u));

  const handleShareProfile = async () => {
    const url = `${window.location.origin}/?u=${profile.username}`;
    await navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleFollowToggle = async () => {
    setBusyFollow(true);
    try {
      await toggleFollowUser(currentUser, profile.uid, isFollowing);
      await onRefresh();
      const updatedFollows = await listFollowsForUser(profile.uid);
      setProfileFollows(updatedFollows);
    } finally {
      setBusyFollow(false);
    }
  };

  const incompleteOwnProfile =
    isOwnProfile && !profile.bio && !profile.avatarUrl && profile.interests.length === 0;

  return (
    <div className="space-y-5">
      {/* Profile Header Card */}
      <div className="bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden">
        <div className="h-36 sm:h-48 bg-[#F8F7FB] border-b border-[#EAE7EF]">
          {profile.coverUrl && (
            <img
              src={profile.coverUrl}
              alt={`${profile.displayName} cover`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-12 mb-4">
            <OrbitAvatar
              src={profile.avatarUrl}
              name={profile.displayName}
              size="xl"
              orbitRing
            />

            <div className="flex flex-wrap items-center gap-2 pt-14 sm:pt-0">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAE7EF] bg-white text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                >
                  <Edit3 size={14} />
                  Edit profile
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busyFollow}
                    onClick={() => void handleFollowToggle()}
                    className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                      isFollowing
                        ? 'border border-[#EAE7EF] bg-white text-[#17151D] hover:bg-[#F8F7FB]'
                        : 'bg-[#7251C7] text-white hover:bg-[#5F41AF]'
                    }`}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onMessageUser(profile.uid)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EAE7EF] bg-white text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                  >
                    <MessageCircle size={14} />
                    Message
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleMuteUser(currentUser.uid, profile.uid, isMuted);
                      await onRefresh();
                    }}
                    title={isMuted ? 'Unmute user' : 'Mute user'}
                    aria-label={isMuted ? 'Unmute user' : 'Mute user'}
                    className={`p-2 rounded-xl border text-xs ${
                      isMuted
                        ? 'border-[#7251C7] bg-[#EEE8FC] text-[#7251C7]'
                        : 'border-[#EAE7EF] text-[#777381] hover:text-[#17151D]'
                    }`}
                  >
                    <VolumeX size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleBlockUser(currentUser.uid, profile.uid, isBlocked);
                      await onRefresh();
                    }}
                    title={isBlocked ? 'Unblock user' : 'Block user'}
                    aria-label={isBlocked ? 'Unblock user' : 'Block user'}
                    className={`p-2 rounded-xl border text-xs ${
                      isBlocked
                        ? 'border-red-300 bg-red-50 text-red-600'
                        : 'border-[#EAE7EF] text-[#777381] hover:text-red-600'
                    }`}
                  >
                    <Ban size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReport(true)}
                    title="Report profile"
                    aria-label="Report profile"
                    className="p-2 rounded-xl border border-[#EAE7EF] text-[#777381] hover:text-[#17151D]"
                  >
                    <Flag size={15} />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => void handleShareProfile()}
                title="Copy profile link"
                aria-label="Share profile"
                className="p-2 rounded-xl border border-[#EAE7EF] text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
              >
                {copiedShare ? <Check size={15} className="text-[#7251C7]" /> : <Share2 size={15} />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-0.5">
            <h1 className="font-display text-2xl font-bold text-[#17151D]">
              {profile.displayName}
            </h1>
            {profile.isPrivate && (
              <span className="inline-flex items-center gap-1 text-xs text-[#777381]">
                <Lock size={13} />
                Private
              </span>
            )}
          </div>
          <p className="text-sm text-[#777381] mb-3">@{profile.username}</p>

          {incompleteOwnProfile ? (
            <div className="p-4 rounded-xl bg-[#F8F7FB] border border-[#EAE7EF] mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#17151D]">Your story starts here.</p>
                <p className="text-xs text-[#777381]">
                  Add a photo, biography, and interests to introduce yourself.
                </p>
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                className="px-3.5 py-1.5 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
              >
                Complete profile
              </button>
            </div>
          ) : (
            profile.bio && (
              <p className="text-sm text-[#17151D] leading-relaxed mb-3 whitespace-pre-wrap">
                {profile.bio}
              </p>
            )
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#777381] mb-4">
            {profile.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={13} />
                {profile.location}
              </span>
            )}
            {profile.website && /^https?:\/\//i.test(profile.website) && (
              <a
                href={profile.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#7251C7] hover:underline"
              >
                <Globe size={13} />
                {profile.website.replace(/^https?:\/\//i, '')}
              </a>
            )}
            {dobVisible && (
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} />
                {dobVisible}
              </span>
            )}
          </div>

          {profile.interests.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#777381] mb-4">
              <span>Interests:</span>
              {profile.interests.map((interest, idx) => (
                <React.Fragment key={interest}>
                  <button
                    type="button"
                    onClick={() => onSelectInterest(interest)}
                    className="text-[#7251C7] hover:underline font-medium"
                  >
                    {interest}
                  </button>
                  {idx < profile.interests.length - 1 && <span aria-hidden="true">·</span>}
                </React.Fragment>
              ))}
            </div>
          )}

          <div className="flex items-center gap-5 pt-3 border-t border-[#EAE7EF] text-xs">
            <button
              type="button"
              onClick={() => setModalListType('followers')}
              className="hover:text-[#7251C7] transition-colors"
            >
              <span className="font-semibold text-[#17151D] tabular-nums">
                {profile.followersCount}
              </span>{' '}
              <span className="text-[#777381]">Followers</span>
            </button>
            <button
              type="button"
              onClick={() => setModalListType('following')}
              className="hover:text-[#7251C7] transition-colors"
            >
              <span className="font-semibold text-[#17151D] tabular-nums">
                {profile.followingCount}
              </span>{' '}
              <span className="text-[#777381]">Following</span>
            </button>
            <div>
              <span className="font-semibold text-[#17151D] tabular-nums">
                {profile.postsCount}
              </span>{' '}
              <span className="text-[#777381]">Posts</span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setTab('posts')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            tab === 'posts' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
          }`}
        >
          Posts
        </button>
        <button
          type="button"
          onClick={() => setTab('media')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            tab === 'media' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
          }`}
        >
          Media
        </button>
        {isOwnProfile && (
          <button
            type="button"
            onClick={() => setTab('saved')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap inline-flex items-center gap-1 ${
              tab === 'saved' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
            }`}
          >
            <Bookmark size={12} />
            Saved
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('orbit')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            tab === 'orbit' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
          }`}
        >
          My Orbit
        </button>
        <button
          type="button"
          onClick={() => setTab('circles')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
            tab === 'circles' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
          }`}
        >
          Circles
        </button>
      </div>

      {/* Tab Content */}
      {!canViewPrivatePosts && (tab === 'posts' || tab === 'media') ? (
        <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center">
          <Lock size={24} className="text-[#7251C7] mx-auto mb-2" />
          <p className="font-display text-base font-semibold text-[#17151D] mb-1">
            This account is private
          </p>
          <p className="text-xs text-[#777381]">
            Follow @{profile.username} to see their posts and shared media.
          </p>
        </div>
      ) : (
        <>
          {tab === 'posts' && (
            userPosts.length === 0 ? (
              <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center text-sm text-[#777381]">
                {isOwnProfile
                  ? 'You have not published any posts yet.'
                  : `@${profile.username} has not posted yet.`}
              </div>
            ) : (
              <div className="space-y-4">
                {userPosts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    currentUser={currentUser}
                    isBookmarked={bookmarkedIds.includes(p.id)}
                    onOpenProfile={onOpenProfile}
                    onOpenCommunity={onOpenCommunity}
                    onSelectHashtag={onSelectInterest}
                    onChanged={onRefresh}
                  />
                ))}
              </div>
            )
          )}

          {tab === 'media' && (
            mediaPosts.length === 0 ? (
              <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center text-sm text-[#777381]">
                No photos or videos shared yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {mediaPosts.map((p) => (
                  <div
                    key={p.id}
                    className="aspect-square rounded-xl overflow-hidden border border-[#EAE7EF] bg-[#F8F7FB]"
                  >
                    {p.mediaType === 'video' ? (
                      <video src={p.mediaUrl} controls className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={p.mediaUrl}
                        alt={p.content || 'Profile media'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'saved' && isOwnProfile && (
            savedPosts.length === 0 ? (
              <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center text-sm text-[#777381]">
                Bookmarked posts you save appear privately here.
              </div>
            ) : (
              <div className="space-y-4">
                {savedPosts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    currentUser={currentUser}
                    isBookmarked
                    onOpenProfile={onOpenProfile}
                    onOpenCommunity={onOpenCommunity}
                    onSelectHashtag={onSelectInterest}
                    onChanged={onRefresh}
                  />
                ))}
              </div>
            )
          )}

          {tab === 'orbit' && (
            <MyOrbitView
              centerUser={profile}
              allUsers={allUsers}
              followerIds={profileFollows.followerIds}
              followingIds={profileFollows.followingIds}
              joinedCommunities={profileCircles}
              onOpenProfile={onOpenProfile}
              onOpenCommunity={onOpenCommunity}
              onSelectInterest={onSelectInterest}
              compact
            />
          )}

          {tab === 'circles' && (
            <div className="bg-white border border-[#EAE7EF] rounded-2xl p-5">
              {profileCircles.length === 0 ? (
                <p className="text-sm text-[#777381] text-center py-6">
                  No Gravity Circles hosted yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profileCircles.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenCommunity(c.id)}
                      className="text-left p-4 rounded-xl border border-[#EAE7EF] hover:border-[#7251C7]/50"
                    >
                      <p className="font-display text-sm font-semibold text-[#17151D]">{c.name}</p>
                      <p className="text-xs text-[#777381] line-clamp-2 mt-1">{c.description}</p>
                      <p className="text-[11px] text-[#777381] mt-2 tabular-nums">
                        {c.membersCount} members
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {modalListType && (
        <UserListModal
          title={modalListType === 'followers' ? 'Followers' : 'Following'}
          users={modalListType === 'followers' ? followerUsers : followingUsers}
          emptyMessage={
            modalListType === 'followers'
              ? 'No followers yet.'
              : 'Not following anyone yet.'
          }
          onSelectUser={onOpenProfile}
          onClose={() => setModalListType(null)}
        />
      )}

      {showReport && (
        <ReportModal
          reporterId={currentUser.uid}
          targetType="user"
          targetId={profile.uid}
          targetLabel={`@${profile.username}`}
          onClose={() => setShowReport(false)}
        />
      )}
    </div>
  );
};
