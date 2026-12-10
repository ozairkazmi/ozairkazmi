import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Flag,
  Globe,
  Lock,
  Plus,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { uploadMediaFile } from '../lib/media';
import {
  approveCommunityRequest,
  createCommunity,
  joinPublicCommunity,
  leaveCommunity,
  listCommunityMembers,
  listCommunityPosts,
  listCommunityRequests,
  rejectCommunityRequest,
  requestJoinPrivateCommunity,
} from '../lib/orbitService';
import type {
  Community,
  CommunityMember,
  CommunityPrivacy,
  CommunityRequest,
  PostItem,
  PublicUserProfile,
} from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { ReportModal } from './ReportModal';

interface CommunitiesViewProps {
  currentUser: PublicUserProfile;
  communities: Community[];
  joinedCommunityIds: string[];
  bookmarkedIds: string[];
  selectedCommunityId: string | null;
  onSelectCommunity: (id: string | null) => void;
  onOpenProfile: (uid: string) => void;
  onRefresh: () => Promise<void>;
}

export const CommunitiesView: React.FC<CommunitiesViewProps> = ({
  currentUser,
  communities,
  joinedCommunityIds,
  bookmarkedIds,
  selectedCommunityId,
  onSelectCommunity,
  onOpenProfile,
  onRefresh,
}) => {
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [privacy, setPrivacy] = useState<CommunityPrivacy>('public');
  const [rulesText, setRulesText] = useState('');
  const [topicsText, setTopicsText] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Active community detail state
  const activeCommunity = communities.find((c) => c.id === selectedCommunityId) || null;
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [requests, setRequests] = useState<CommunityRequest[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [detailTab, setDetailTab] = useState<'posts' | 'members' | 'rules' | 'requests'>('posts');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [requestedPending, setRequestedPending] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const isMember = activeCommunity ? joinedCommunityIds.includes(activeCommunity.id) : false;
  const isOwner = activeCommunity ? activeCommunity.ownerId === currentUser.uid : false;

  const loadCommunityDetails = async (community: Community) => {
    setLoadingDetail(true);
    try {
      const memberList = await listCommunityMembers(community.id);
      setMembers(memberList);
      const userIsMember = memberList.some((m) => m.userId === currentUser.uid);

      if (community.privacy === 'public' || userIsMember) {
        const commPosts = await listCommunityPosts(community.id);
        setPosts(commPosts);
      } else {
        setPosts([]);
      }

      if (community.ownerId === currentUser.uid && community.privacy === 'private') {
        const reqs = await listCommunityRequests(community.id);
        setRequests(reqs);
      } else {
        setRequests([]);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (activeCommunity) {
      setDetailTab('posts');
      setRequestedPending(false);
      void loadCommunityDetails(activeCommunity);
    }
  }, [activeCommunity?.id]);

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    try {
      const { url } = await uploadMediaFile(file, 'communities');
      setCoverUrl(url);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to upload cover.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || !description.trim()) {
      setCreateError('Please provide a community name and description.');
      return;
    }
    setCreating(true);
    setCreateError('');
    try {
      const rules = rulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 10);
      const topics = topicsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);
      const id = await createCommunity({
        owner: currentUser,
        name,
        description,
        coverUrl,
        privacy,
        rules,
        topics,
      });
      setName('');
      setDescription('');
      setCoverUrl('');
      setRulesText('');
      setTopicsText('');
      setShowCreate(false);
      await onRefresh();
      onSelectCommunity(id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Could not create Gravity Circle.');
    } finally {
      setCreating(false);
    }
  };

  if (activeCommunity) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => onSelectCommunity(null)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777381] hover:text-[#17151D]"
        >
          <ArrowLeft size={15} />
          All Gravity Circles
        </button>

        {/* Community Header Card */}
        <div className="bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden">
          <div className="h-36 sm:h-44 bg-[#F8F7FB] border-b border-[#EAE7EF]">
            {activeCommunity.coverUrl && (
              <img
                src={activeCommunity.coverUrl}
                alt={activeCommunity.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>
          <div className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="font-display text-2xl font-bold text-[#17151D]">
                    {activeCommunity.name}
                  </h1>
                  <span className="inline-flex items-center gap-1 text-xs text-[#777381]">
                    {activeCommunity.privacy === 'private' ? <Lock size={13} /> : <Globe size={13} />}
                    {activeCommunity.privacy === 'private' ? 'Private' : 'Public'}
                  </span>
                </div>
                <p className="text-sm text-[#777381] leading-relaxed mb-3">
                  {activeCommunity.description}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#777381] tabular-nums">
                  <span>{activeCommunity.membersCount} members</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeCommunity.postsCount} posts</span>
                  <span aria-hidden="true">·</span>
                  <span>Hosted by @{activeCommunity.ownerUsername}</span>
                </div>
                {activeCommunity.topics.length > 0 && (
                  <p className="mt-2 text-xs text-[#7251C7]">
                    {activeCommunity.topics.join(' · ')}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isOwner && (
                  isMember ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await leaveCommunity(activeCommunity.id, currentUser.uid);
                        await onRefresh();
                        await loadCommunityDetails(activeCommunity);
                      }}
                      className="px-4 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
                    >
                      Leave circle
                    </button>
                  ) : activeCommunity.privacy === 'public' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await joinPublicCommunity(activeCommunity, currentUser);
                        await onRefresh();
                        await loadCommunityDetails(activeCommunity);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
                    >
                      Join circle
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={requestedPending}
                      onClick={async () => {
                        await requestJoinPrivateCommunity(activeCommunity.id, currentUser);
                        setRequestedPending(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-60"
                    >
                      {requestedPending ? 'Request sent' : 'Request to join'}
                    </button>
                  )
                )}

                {!isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowReport(true)}
                    aria-label="Report Gravity Circle"
                    className="p-2 rounded-xl border border-[#EAE7EF] text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
                  >
                    <Flag size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#EAE7EF] flex items-center gap-1 p-1 bg-[#F8F7FB] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setDetailTab('posts')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  detailTab === 'posts' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                }`}
              >
                Posts
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('members')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  detailTab === 'members' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                }`}
              >
                Members ({members.length})
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('rules')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  detailTab === 'rules' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                }`}
              >
                Rules
              </button>
              {isOwner && activeCommunity.privacy === 'private' && (
                <button
                  type="button"
                  onClick={() => setDetailTab('requests')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    detailTab === 'requests' ? 'bg-white text-[#17151D] shadow-xs' : 'text-[#777381]'
                  }`}
                >
                  Requests ({requests.length})
                </button>
              )}
            </div>
          </div>
        </div>

        {detailTab === 'posts' && (
          <div>
            {isMember && (
              <PostComposer
                currentUser={currentUser}
                fixedCommunity={activeCommunity}
                onPostCreated={async () => {
                  await onRefresh();
                  await loadCommunityDetails(activeCommunity);
                }}
                placeholder={`Share an update in ${activeCommunity.name}...`}
              />
            )}

            {activeCommunity.privacy === 'private' && !isMember ? (
              <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center">
                <Lock size={24} className="text-[#7251C7] mx-auto mb-2" />
                <p className="font-display text-base font-semibold text-[#17151D] mb-1">
                  This Gravity Circle is private
                </p>
                <p className="text-xs text-[#777381]">
                  Request membership to view discussions and publish posts here.
                </p>
              </div>
            ) : loadingDetail ? (
              <p className="text-xs text-[#777381] p-4">Loading circle posts...</p>
            ) : posts.length === 0 ? (
              <div className="bg-white border border-[#EAE7EF] rounded-2xl p-8 text-center">
                <p className="font-display text-base font-semibold text-[#17151D] mb-1">
                  No posts in {activeCommunity.name} yet
                </p>
                <p className="text-xs text-[#777381]">
                  {isMember ? 'Start the conversation above.' : 'Join this circle to post updates.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    currentUser={currentUser}
                    isBookmarked={bookmarkedIds.includes(p.id)}
                    onOpenProfile={onOpenProfile}
                    onChanged={async () => {
                      await onRefresh();
                      await loadCommunityDetails(activeCommunity);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {detailTab === 'members' && (
          <div className="bg-white border border-[#EAE7EF] rounded-2xl divide-y divide-[#EAE7EF]">
            {members.map((m) => (
              <button
                key={m.userId}
                type="button"
                onClick={() => onOpenProfile(m.userId)}
                className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-[#F8F7FB] text-left"
              >
                <div className="flex items-center gap-3">
                  <OrbitAvatar src={m.avatarUrl} name={m.displayName} size="sm" />
                  <div>
                    <p className="text-sm font-medium text-[#17151D]">{m.displayName}</p>
                    <p className="text-xs text-[#777381]">@{m.username}</p>
                  </div>
                </div>
                <span className="text-xs text-[#777381] capitalize">{m.role}</span>
              </button>
            ))}
          </div>
        )}

        {detailTab === 'rules' && (
          <div className="bg-white border border-[#EAE7EF] rounded-2xl p-6">
            <h3 className="font-display text-base font-semibold text-[#17151D] mb-3 flex items-center gap-2">
              <Shield size={16} className="text-[#7251C7]" />
              Circle guidelines
            </h3>
            {activeCommunity.rules.length === 0 ? (
              <p className="text-xs text-[#777381]">
                No custom rules set. Standard ORBIT community guidelines apply.
              </p>
            ) : (
              <ol className="space-y-2.5 text-sm text-[#17151D]">
                {activeCommunity.rules.map((rule, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="text-xs font-semibold text-[#7251C7] tabular-nums mt-0.5">
                      0{i + 1}.
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {detailTab === 'requests' && isOwner && (
          <div className="bg-white border border-[#EAE7EF] rounded-2xl divide-y divide-[#EAE7EF]">
            {requests.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#777381]">
                No pending membership requests.
              </div>
            ) : (
              requests.map((req) => (
                <div key={req.userId} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(req.userId)}
                    className="flex items-center gap-3 text-left"
                  >
                    <OrbitAvatar src={req.avatarUrl} name={req.displayName} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-[#17151D]">{req.displayName}</p>
                      <p className="text-xs text-[#777381]">@{req.username}</p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await approveCommunityRequest(activeCommunity, req, currentUser);
                        await onRefresh();
                        await loadCommunityDetails(activeCommunity);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] inline-flex items-center gap-1"
                    >
                      <Check size={13} />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await rejectCommunityRequest(activeCommunity.id, req.userId);
                        await loadCommunityDetails(activeCommunity);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#EAE7EF] text-xs font-medium text-[#777381] hover:text-[#17151D]"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {showReport && (
          <ReportModal
            reporterId={currentUser.uid}
            targetType="community"
            targetId={activeCommunity.id}
            targetLabel={activeCommunity.name}
            onClose={() => setShowReport(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#EAE7EF] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-[#17151D]">Gravity Circles</h1>
          <p className="text-xs text-[#777381]">
            Discover communities built around shared interests, or start your own.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] transition-colors"
        >
          <Plus size={15} />
          Create Gravity Circle
        </button>
      </div>

      {communities.length === 0 ? (
        <div className="bg-white border border-[#EAE7EF] rounded-2xl p-10 text-center">
          <Users size={30} className="text-[#7251C7] mx-auto mb-3" />
          <h2 className="font-display text-lg font-semibold text-[#17151D] mb-1">
            Find your Gravity Circle.
          </h2>
          <p className="text-sm text-[#777381] max-w-sm mx-auto mb-5 leading-relaxed">
            Discover communities that match your interests, or create the first Gravity Circle for people to join.
          </p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
          >
            <Plus size={15} />
            Create first circle
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {communities.map((circle) => {
            const joined = joinedCommunityIds.includes(circle.id);
            return (
              <div
                key={circle.id}
                className="bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectCommunity(circle.id)}
                  className="text-left flex-1 flex flex-col"
                >
                  <div className="h-28 bg-[#F8F7FB] border-b border-[#EAE7EF] w-full">
                    {circle.coverUrl && (
                      <img
                        src={circle.coverUrl}
                        alt={circle.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-display text-base font-semibold text-[#17151D] truncate">
                          {circle.name}
                        </h3>
                        <span className="text-[11px] text-[#777381] inline-flex items-center gap-1 shrink-0">
                          {circle.privacy === 'private' ? <Lock size={11} /> : <Globe size={11} />}
                          {circle.privacy}
                        </span>
                      </div>
                      <p className="text-xs text-[#777381] line-clamp-2 mb-3">{circle.description}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#777381] pt-2 border-t border-[#EAE7EF]">
                      <span className="tabular-nums">
                        {circle.membersCount} members · {circle.postsCount} posts
                      </span>
                      <span className={`font-medium ${joined ? 'text-[#7251C7]' : 'text-[#17151D]'}`}>
                        {joined ? 'Joined' : 'Open'}
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Gravity Circle Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-lg my-6 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7EF]">
              <h2 className="font-display text-base font-semibold text-[#17151D]">
                Create a Gravity Circle
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCommunity} className="p-6 space-y-4">
              {createError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {createError}
                </div>
              )}

              <div className="relative h-28 rounded-xl bg-[#F8F7FB] border border-[#EAE7EF] overflow-hidden">
                {coverUrl && (
                  <img
                    src={coverUrl}
                    alt="Community cover"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
                <label className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#EAE7EF] text-xs font-medium text-[#17151D] cursor-pointer">
                  <Camera size={14} />
                  {uploadingCover ? 'Uploading...' : 'Cover image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUploadCover}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1">Circle name</label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Analog Photography, Indie Builders..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What brings people together in this circle?"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#17151D] mb-1">Privacy</label>
                  <select
                    value={privacy}
                    onChange={(e) => setPrivacy(e.target.value as CommunityPrivacy)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAE7EF] bg-white text-sm focus:outline-none focus:border-[#7251C7]"
                  >
                    <option value="public">Public (anyone can join)</option>
                    <option value="private">Private (approval required)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#17151D] mb-1">
                    Topics <span className="text-[#777381] font-normal">(comma-separated)</span>
                  </label>
                  <input
                    type="text"
                    value={topicsText}
                    onChange={(e) => setTopicsText(e.target.value)}
                    placeholder="Design, Minimalism"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#17151D] mb-1">
                  Community rules <span className="text-[#777381] font-normal">(one per line, optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={rulesText}
                  onChange={(e) => setRulesText(e.target.value)}
                  placeholder="Be respectful and constructive.&#10;No promotional spam."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7EF] text-xs focus:outline-none focus:border-[#7251C7] resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || uploadingCover}
                  className="px-5 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create circle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
