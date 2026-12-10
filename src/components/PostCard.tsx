import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Edit3,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Reply,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  addPostComment,
  checkPostLiked,
  deletePost,
  deletePostComment,
  editPost,
  formatRelativeTime,
  listPostComments,
  toggleBookmarkPost,
  toggleLikePost,
} from '../lib/orbitService';
import type { PostComment, PostItem, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';
import { ReportModal } from './ReportModal';

interface PostCardProps {
  post: PostItem;
  currentUser: PublicUserProfile;
  isBookmarked: boolean;
  onOpenProfile: (uid: string) => void;
  onOpenCommunity?: (communityId: string) => void;
  onSelectHashtag?: (tag: string) => void;
  onChanged: () => Promise<void>;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUser,
  isBookmarked,
  onOpenProfile,
  onOpenCommunity,
  onSelectHashtag,
  onChanged,
}) => {
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount);
  const [bookmarked, setBookmarked] = useState(isBookmarked);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);

  const [showMenu, setShowMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [savingEdit, setSavingEdit] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const isOwner = post.authorId === currentUser.uid;

  useEffect(() => {
    setLikesCount(post.likesCount);
    setCommentsCount(post.commentsCount);
  }, [post.likesCount, post.commentsCount]);

  useEffect(() => {
    setBookmarked(isBookmarked);
  }, [isBookmarked]);

  useEffect(() => {
    let active = true;
    void checkPostLiked(post.id, currentUser.uid).then((val) => {
      if (active) setLiked(val);
    });
    return () => {
      active = false;
    };
  }, [post.id, currentUser.uid]);

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      const list = await listPostComments(post.id);
      setComments(list);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleToggleComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) {
      void loadComments();
    }
  };

  const handleLike = async () => {
    const prevLiked = liked;
    setLiked(!prevLiked);
    setLikesCount((c) => Math.max(0, c + (prevLiked ? -1 : 1)));
    try {
      await toggleLikePost(post, currentUser, prevLiked);
    } catch {
      setLiked(prevLiked);
      setLikesCount((c) => Math.max(0, c + (prevLiked ? 1 : -1)));
    }
  };

  const handleBookmark = async () => {
    const prev = bookmarked;
    setBookmarked(!prev);
    try {
      await toggleBookmarkPost(post.id, currentUser.uid, prev);
      await onChanged();
    } catch {
      setBookmarked(prev);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const text = commentText;
    const parent = replyTo;
    setCommentText('');
    setReplyTo(null);
    setCommentsCount((c) => c + 1);
    await addPostComment({
      post,
      actor: currentUser,
      content: text,
      parentCommentId: parent?.id || '',
      replyToAuthorId: parent?.authorId,
    });
    await loadComments();
  };

  const handleDeleteComment = async (commentId: string) => {
    setCommentsCount((c) => Math.max(0, c - 1));
    await deletePostComment(post.id, commentId);
    await loadComments();
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    setSavingEdit(true);
    try {
      await editPost(post.id, editContent);
      setEditing(false);
      await onChanged();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async () => {
    setShowMenu(false);
    await deletePost(post);
    await onChanged();
  };

  const handleShare = async () => {
    const shareText = `${post.authorDisplayName} on ORBIT: "${post.content.slice(0, 120)}"`;
    const url = `${window.location.origin}/?post=${post.id}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ORBIT Post', text: shareText, url });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const renderContentWithHashtags = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, i) => {
      if (part.startsWith('#') && part.length > 1) {
        const tag = part.slice(1).toLowerCase();
        return (
          <button
            key={`${part}-${i}`}
            type="button"
            onClick={() => onSelectHashtag?.(tag)}
            className="text-[#7251C7] hover:underline font-medium"
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  const topComments = comments.filter((c) => !c.parentCommentId);
  const repliesByParent = new Map<string, PostComment[]>();
  for (const c of comments) {
    if (c.parentCommentId) {
      const existing = repliesByParent.get(c.parentCommentId) || [];
      existing.push(c);
      repliesByParent.set(c.parentCommentId, existing);
    }
  }

  return (
    <>
      <article className="bg-white border border-[#EAE7EF] rounded-2xl p-5 transition-colors">
        {/* Post Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <OrbitAvatar
              src={post.authorAvatarUrl}
              name={post.authorDisplayName}
              size="md"
              onClick={() => onOpenProfile(post.authorId)}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenProfile(post.authorId)}
                  className="font-display text-sm font-semibold text-[#17151D] hover:text-[#7251C7] truncate"
                >
                  {post.authorDisplayName}
                </button>
                <span className="text-xs text-[#777381] truncate">@{post.authorUsername}</span>
                <span className="text-xs text-[#777381]" aria-hidden="true">·</span>
                <span className="text-xs text-[#777381] tabular-nums">
                  {formatRelativeTime(post.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#777381] mt-0.5">
                {post.communityName ? (
                  <button
                    type="button"
                    onClick={() => onOpenCommunity?.(post.communityId)}
                    className="text-[#7251C7] hover:underline font-medium"
                  >
                    {post.communityName}
                  </button>
                ) : (
                  <span>{post.visibility === 'followers' ? 'Followers only' : 'Public'}</span>
                )}
              </div>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMenu((m) => !m)}
              aria-label="Post options"
              className="p-2 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
            >
              <MoreHorizontal size={18} />
            </button>
            {showMenu && (
              <div className="absolute right-0 mt-1 w-44 bg-white border border-[#EAE7EF] rounded-xl shadow-lg py-1 z-20">
                {isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(false);
                        setEditContent(post.content);
                        setEditing(true);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-[#17151D] hover:bg-[#F8F7FB] flex items-center gap-2"
                    >
                      <Edit3 size={14} />
                      Edit post
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePost()}
                      className="w-full px-3.5 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
                    >
                      <Trash2 size={14} />
                      Delete post
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      setShowReport(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-[#17151D] hover:bg-[#F8F7FB] flex items-center gap-2"
                  >
                    <Flag size={14} />
                    Report post
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Post Content */}
        {editing ? (
          <div className="mt-3 space-y-2.5">
            <textarea
              rows={3}
              maxLength={2000}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7EF] text-sm focus:outline-none focus:border-[#7251C7] resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg border border-[#EAE7EF] text-xs font-medium text-[#17151D]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="px-3.5 py-1.5 rounded-lg bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
              >
                {savingEdit ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </div>
        ) : (
          post.content && (
            <p className="mt-3 text-[15px] text-[#17151D] leading-relaxed whitespace-pre-wrap break-words">
              {renderContentWithHashtags(post.content)}
            </p>
          )
        )}

        {/* Post Media */}
        {post.mediaUrl && (
          <div className="mt-3.5 rounded-xl overflow-hidden border border-[#EAE7EF] bg-[#F8F7FB]">
            {post.mediaType === 'video' ? (
              <video src={post.mediaUrl} controls className="w-full max-h-[480px] object-contain" />
            ) : (
              <img
                src={post.mediaUrl}
                alt={`Post by ${post.authorDisplayName}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[520px] object-cover"
              />
            )}
          </div>
        )}

        {/* Action Bar */}
        <div className="mt-4 pt-3 border-t border-[#EAE7EF] flex items-center justify-between">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => void handleLike()}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                liked
                  ? 'text-[#7251C7] bg-[#EEE8FC]'
                  : 'text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]'
              }`}
            >
              <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
              <span className="tabular-nums">{likesCount}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB] transition-colors"
            >
              <MessageCircle size={16} />
              <span className="tabular-nums">{commentsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB] transition-colors"
            >
              {copiedShare ? <Check size={16} className="text-[#7251C7]" /> : <Share2 size={16} />}
              <span>{copiedShare ? 'Copied' : 'Share'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleBookmark()}
            aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark post'}
            className={`p-2 rounded-lg transition-colors ${
              bookmarked
                ? 'text-[#7251C7] bg-[#EEE8FC]'
                : 'text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]'
            }`}
          >
            <Bookmark size={16} fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Comments Drawer */}
        {showComments && (
          <div className="mt-4 pt-4 border-t border-[#EAE7EF] space-y-4">
            <form onSubmit={handleAddComment} className="space-y-2">
              {replyTo && (
                <div className="flex items-center justify-between text-xs text-[#7251C7] bg-[#EEE8FC] px-3 py-1.5 rounded-lg">
                  <span>Replying to @{replyTo.authorUsername}</span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="font-medium hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <div className="flex gap-2">
                <OrbitAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="xs" />
                <input
                  type="text"
                  maxLength={1000}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={replyTo ? `Reply to @${replyTo.authorUsername}...` : 'Write a comment...'}
                  className="flex-1 px-3 py-1.5 rounded-xl border border-[#EAE7EF] text-xs focus:outline-none focus:border-[#7251C7]"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-3.5 py-1.5 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF] disabled:opacity-50"
                >
                  Send
                </button>
              </div>
            </form>

            {loadingComments ? (
              <p className="text-xs text-[#777381]">Loading comments...</p>
            ) : topComments.length === 0 ? (
              <p className="text-xs text-[#777381]">No comments yet. Start the conversation.</p>
            ) : (
              <div className="space-y-3">
                {topComments.map((comment) => {
                  const replies = repliesByParent.get(comment.id) || [];
                  return (
                    <div key={comment.id} className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <OrbitAvatar
                          src={comment.authorAvatarUrl}
                          name={comment.authorDisplayName}
                          size="xs"
                          onClick={() => onOpenProfile(comment.authorId)}
                        />
                        <div className="flex-1 min-w-0 bg-[#F8F7FB] rounded-xl px-3.5 py-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => onOpenProfile(comment.authorId)}
                                className="text-xs font-semibold text-[#17151D] hover:text-[#7251C7] truncate"
                              >
                                {comment.authorDisplayName}
                              </button>
                              <span className="text-[11px] text-[#777381]">
                                · {formatRelativeTime(comment.createdAt)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setReplyTo(comment)}
                                className="text-[11px] text-[#777381] hover:text-[#7251C7] inline-flex items-center gap-1"
                              >
                                <Reply size={12} />
                                Reply
                              </button>
                              {(comment.authorId === currentUser.uid || isOwner) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(comment.id)}
                                  aria-label="Delete comment"
                                  className="text-[11px] text-[#777381] hover:text-red-600"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs text-[#17151D] mt-1 leading-relaxed break-words">
                            {comment.content}
                          </p>
                        </div>
                      </div>

                      {replies.length > 0 && (
                        <div className="pl-8 space-y-2">
                          {replies.map((reply) => (
                            <div key={reply.id} className="flex items-start gap-2">
                              <OrbitAvatar
                                src={reply.authorAvatarUrl}
                                name={reply.authorDisplayName}
                                size="xs"
                                onClick={() => onOpenProfile(reply.authorId)}
                              />
                              <div className="flex-1 min-w-0 bg-[#F8F7FB] rounded-xl px-3 py-2">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <button
                                      type="button"
                                      onClick={() => onOpenProfile(reply.authorId)}
                                      className="text-xs font-semibold text-[#17151D] hover:text-[#7251C7] truncate"
                                    >
                                      {reply.authorDisplayName}
                                    </button>
                                    <span className="text-[11px] text-[#777381]">
                                      · {formatRelativeTime(reply.createdAt)}
                                    </span>
                                  </div>
                                  {(reply.authorId === currentUser.uid || isOwner) && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteComment(reply.id)}
                                      aria-label="Delete reply"
                                      className="text-[11px] text-[#777381] hover:text-red-600"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  )}
                                </div>
                                <p className="text-xs text-[#17151D] mt-0.5 leading-relaxed break-words">
                                  {reply.content}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </article>

      {showReport && (
        <ReportModal
          reporterId={currentUser.uid}
          targetType="post"
          targetId={post.id}
          targetLabel={`@${post.authorUsername}'s post`}
          onClose={() => setShowReport(false)}
        />
      )}
    </>
  );
};
