import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Community,
  CommunityMember,
  CommunityPrivacy,
  CommunityRequest,
  Conversation,
  DirectMessage,
  FollowRecord,
  MediaType,
  NotificationItem,
  NotificationType,
  PostComment,
  PostItem,
  PostVisibility,
  PrivateUserAccount,
  PublicUserProfile,
  StoryItem,
} from '../types/orbit';

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 30);
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]+/g) || [];
  const unique = Array.from(new Set(matches.map((tag) => tag.slice(1).toLowerCase())));
  return unique.slice(0, 10);
}

export async function checkUsernameAvailable(username: string, currentUid?: string): Promise<boolean> {
  const clean = normalizeUsername(username).toLowerCase();
  if (clean.length < 3) return false;
  const path = `usernames/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    if (!snap.exists()) return true;
    const data = snap.data() as { uid?: string };
    return Boolean(currentUid && data.uid === currentUid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getUserProfile(uid: string): Promise<PublicUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as PublicUserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function getPrivateAccount(uid: string): Promise<PrivateUserAccount | null> {
  const path = `users/${uid}/private/account`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'account'));
    if (!snap.exists()) return null;
    return snap.data() as PrivateUserAccount;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createUserProfileAndAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  bio?: string;
  avatarUrl?: string;
  coverUrl?: string;
  location?: string;
  website?: string;
  interests?: string[];
  dateOfBirth?: string;
  showDateOfBirth?: boolean;
  isPrivate?: boolean;
  profileCompleted: boolean;
}): Promise<PublicUserProfile> {
  const cleanUsername = normalizeUsername(params.username);
  const usernameLower = cleanUsername.toLowerCase();
  const available = await checkUsernameAvailable(usernameLower, params.uid);
  if (!available) {
    throw new Error('This username is already taken.');
  }

  const batch = writeBatch(db);
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'account');
  const usernameRef = doc(db, 'usernames', usernameLower);

  const profilePayload = {
    uid: params.uid,
    username: cleanUsername,
    usernameLower,
    displayName: params.displayName.trim().slice(0, 60) || cleanUsername,
    bio: (params.bio || '').trim().slice(0, 320),
    avatarUrl: (params.avatarUrl || '').trim().slice(0, 600),
    coverUrl: (params.coverUrl || '').trim().slice(0, 600),
    location: (params.location || '').trim().slice(0, 80),
    website: (params.website || '').trim().slice(0, 200),
    interests: (params.interests || []).slice(0, 10),
    isPrivate: Boolean(params.isPrivate),
    profileCompleted: params.profileCompleted,
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(userRef, profilePayload);
  batch.set(privateRef, {
    uid: params.uid,
    email: params.email.trim().slice(0, 254),
    dateOfBirth: (params.dateOfBirth || '').trim().slice(0, 20),
    showDateOfBirth: Boolean(params.showDateOfBirth),
    updatedAt: serverTimestamp(),
  });
  batch.set(usernameRef, {
    uid: params.uid,
    username: cleanUsername,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const created = await getUserProfile(params.uid);
    if (!created) throw new Error('Profile creation failed.');
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  previousUsernameLower: string,
  updates: {
    displayName: string;
    username: string;
    bio: string;
    avatarUrl: string;
    coverUrl: string;
    location: string;
    website: string;
    interests: string[];
    isPrivate: boolean;
    profileCompleted: boolean;
    dateOfBirth?: string;
    showDateOfBirth?: boolean;
    email?: string;
  }
): Promise<PublicUserProfile> {
  const cleanUsername = normalizeUsername(updates.username);
  const newUsernameLower = cleanUsername.toLowerCase();
  if (newUsernameLower !== previousUsernameLower) {
    const available = await checkUsernameAvailable(newUsernameLower, uid);
    if (!available) {
      throw new Error('This username is already taken.');
    }
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), {
    username: cleanUsername,
    usernameLower: newUsernameLower,
    displayName: updates.displayName.trim().slice(0, 60),
    bio: updates.bio.trim().slice(0, 320),
    avatarUrl: updates.avatarUrl.trim().slice(0, 600),
    coverUrl: updates.coverUrl.trim().slice(0, 600),
    location: updates.location.trim().slice(0, 80),
    website: updates.website.trim().slice(0, 200),
    interests: updates.interests.slice(0, 10),
    isPrivate: updates.isPrivate,
    profileCompleted: updates.profileCompleted,
    updatedAt: serverTimestamp(),
  });

  if (newUsernameLower !== previousUsernameLower) {
    if (previousUsernameLower) {
      batch.delete(doc(db, 'usernames', previousUsernameLower));
    }
    batch.set(doc(db, 'usernames', newUsernameLower), {
      uid,
      username: cleanUsername,
      createdAt: serverTimestamp(),
    });
  }

  if (updates.dateOfBirth !== undefined || updates.showDateOfBirth !== undefined) {
    batch.set(
      doc(db, 'users', uid, 'private', 'account'),
      {
        uid,
        email: (updates.email || '').trim().slice(0, 254),
        dateOfBirth: (updates.dateOfBirth || '').trim().slice(0, 20),
        showDateOfBirth: Boolean(updates.showDateOfBirth),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  try {
    await batch.commit();
    const updated = await getUserProfile(uid);
    if (!updated) throw new Error('Could not reload updated profile.');
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function listRegisteredUsers(maxCount = 40): Promise<PublicUserProfile[]> {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicUserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function createNotification(params: {
  recipientId: string;
  actor: PublicUserProfile;
  type: NotificationType;
  targetId: string;
  targetPreview: string;
}): Promise<void> {
  if (params.recipientId === params.actor.uid) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientId: params.recipientId,
      actorId: params.actor.uid,
      actorUsername: params.actor.username,
      actorDisplayName: params.actor.displayName,
      actorAvatarUrl: params.actor.avatarUrl || '',
      type: params.type,
      targetId: params.targetId.slice(0, 260),
      targetPreview: params.targetPreview.slice(0, 140),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function createPost(params: {
  author: PublicUserProfile;
  content: string;
  mediaUrl?: string;
  mediaType?: MediaType;
  visibility?: PostVisibility;
  communityId?: string;
  communityName?: string;
}): Promise<string> {
  const cleanContent = params.content.trim().slice(0, 2000);
  const cleanMedia = (params.mediaUrl || '').trim().slice(0, 600);
  if (!cleanContent && !cleanMedia) {
    throw new Error('Write something or attach media before posting.');
  }

  const postRef = doc(collection(db, 'posts'));
  const batch = writeBatch(db);
  const visibility: PostVisibility = params.communityId
    ? 'community'
    : params.visibility || (params.author.isPrivate ? 'followers' : 'public');

  batch.set(postRef, {
    authorId: params.author.uid,
    authorUsername: params.author.username,
    authorDisplayName: params.author.displayName,
    authorAvatarUrl: params.author.avatarUrl || '',
    content: cleanContent,
    mediaUrl: cleanMedia,
    mediaType: cleanMedia ? params.mediaType || 'image' : 'none',
    hashtags: extractHashtags(cleanContent),
    communityId: (params.communityId || '').slice(0, 128),
    communityName: (params.communityName || '').slice(0, 80),
    visibility,
    likesCount: 0,
    commentsCount: 0,
    bookmarksCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'users', params.author.uid), {
    postsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  if (params.communityId) {
    batch.update(doc(db, 'communities', params.communityId), {
      postsCount: increment(1),
    });
  }

  try {
    await batch.commit();
    return postRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${postRef.id}`);
  }
}

export async function editPost(postId: string, content: string): Promise<void> {
  const clean = content.trim().slice(0, 2000);
  if (!clean) throw new Error('Post content cannot be empty.');
  try {
    await updateDoc(doc(db, 'posts', postId), {
      content: clean,
      hashtags: extractHashtags(clean),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deletePost(post: PostItem): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', post.id));
  batch.update(doc(db, 'users', post.authorId), {
    postsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  if (post.communityId) {
    batch.update(doc(db, 'communities', post.communityId), {
      postsCount: increment(-1),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`);
  }
}

export async function toggleLikePost(post: PostItem, actor: PublicUserProfile, currentlyLiked: boolean): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, { likesCount: increment(-1) });
  } else {
    batch.set(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
    batch.update(postRef, { likesCount: increment(1) });
  }

  try {
    await batch.commit();
    if (!currentlyLiked && post.authorId !== actor.uid) {
      await createNotification({
        recipientId: post.authorId,
        actor,
        type: 'like',
        targetId: post.id,
        targetPreview: post.content.slice(0, 80) || 'your post',
      });
    }
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }
}

export async function checkPostLiked(postId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `posts/${postId}/likes/${uid}`);
  }
}

export async function addPostComment(params: {
  post: PostItem;
  actor: PublicUserProfile;
  content: string;
  parentCommentId?: string;
  replyToAuthorId?: string;
}): Promise<void> {
  const clean = params.content.trim().slice(0, 1000);
  if (!clean) return;
  const commentRef = doc(collection(db, 'posts', params.post.id, 'comments'));
  const batch = writeBatch(db);
  batch.set(commentRef, {
    postId: params.post.id,
    authorId: params.actor.uid,
    authorUsername: params.actor.username,
    authorDisplayName: params.actor.displayName,
    authorAvatarUrl: params.actor.avatarUrl || '',
    content: clean,
    parentCommentId: params.parentCommentId || '',
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'posts', params.post.id), {
    commentsCount: increment(1),
  });

  try {
    await batch.commit();
    if (params.parentCommentId && params.replyToAuthorId && params.replyToAuthorId !== params.actor.uid) {
      await createNotification({
        recipientId: params.replyToAuthorId,
        actor: params.actor,
        type: 'reply',
        targetId: params.post.id,
        targetPreview: clean.slice(0, 80),
      });
    } else if (params.post.authorId !== params.actor.uid) {
      await createNotification({
        recipientId: params.post.authorId,
        actor: params.actor,
        type: 'comment',
        targetId: params.post.id,
        targetPreview: clean.slice(0, 80),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${params.post.id}/comments`);
  }
}

export async function deletePostComment(postId: string, commentId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId, 'comments', commentId));
  batch.update(doc(db, 'posts', postId), { commentsCount: increment(-1) });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
  }
}

export async function listPostComments(postId: string): Promise<PostComment[]> {
  try {
    const q = query(
      collection(db, 'posts', postId, 'comments'),
      where('postId', '==', postId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) }))
      .sort((a, b) => (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`);
  }
}

export async function toggleBookmarkPost(postId: string, uid: string, currentlyBookmarked: boolean): Promise<boolean> {
  const bookmarkId = `${uid}_${postId}`;
  const bookmarkRef = doc(db, 'bookmarks', bookmarkId);
  const postRef = doc(db, 'posts', postId);
  const batch = writeBatch(db);

  if (currentlyBookmarked) {
    batch.delete(bookmarkRef);
    batch.update(postRef, { bookmarksCount: increment(-1) });
  } else {
    batch.set(bookmarkRef, { userId: uid, postId, createdAt: serverTimestamp() });
    batch.update(postRef, { bookmarksCount: increment(1) });
  }

  try {
    await batch.commit();
    return !currentlyBookmarked;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bookmarks/${bookmarkId}`);
  }
}

export async function listUserBookmarkIds(uid: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'bookmarks'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => (d.data() as { postId: string }).postId);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'bookmarks');
  }
}

export async function toggleFollowUser(
  actor: PublicUserProfile,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (actor.uid === targetUid) throw new Error('You cannot follow yourself.');
  const followId = `${actor.uid}_${targetUid}`;
  const followRef = doc(db, 'follows', followId);
  const actorRef = doc(db, 'users', actor.uid);
  const targetRef = doc(db, 'users', targetUid);
  const batch = writeBatch(db);

  if (currentlyFollowing) {
    batch.delete(followRef);
    batch.update(actorRef, { followingCount: increment(-1) });
    batch.update(targetRef, { followersCount: increment(-1) });
  } else {
    batch.set(followRef, {
      followerId: actor.uid,
      followingId: targetUid,
      createdAt: serverTimestamp(),
    });
    batch.update(actorRef, { followingCount: increment(1) });
    batch.update(targetRef, { followersCount: increment(1) });
  }

  try {
    await batch.commit();
    if (!currentlyFollowing) {
      await createNotification({
        recipientId: targetUid,
        actor,
        type: 'follow',
        targetId: actor.uid,
        targetPreview: `@${actor.username} started orbiting you`,
      });
    }
    return !currentlyFollowing;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `follows/${followId}`);
  }
}

export async function listFollowsForUser(uid: string): Promise<{
  followingIds: string[];
  followerIds: string[];
}> {
  try {
    const [followingSnap, followersSnap] = await Promise.all([
      getDocs(query(collection(db, 'follows'), where('followerId', '==', uid), limit(200))),
      getDocs(query(collection(db, 'follows'), where('followingId', '==', uid), limit(200))),
    ]);
    return {
      followingIds: followingSnap.docs.map((d) => (d.data() as FollowRecord).followingId),
      followerIds: followersSnap.docs.map((d) => (d.data() as FollowRecord).followerId),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'follows');
  }
}

export async function toggleBlockUser(blockerId: string, blockedId: string, currentlyBlocked: boolean): Promise<boolean> {
  const blockId = `${blockerId}_${blockedId}`;
  try {
    if (currentlyBlocked) {
      await deleteDoc(doc(db, 'blocks', blockId));
      return false;
    } else {
      await setDoc(doc(db, 'blocks', blockId), {
        blockerId,
        blockedId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${blockId}`);
  }
}

export async function listBlockedUserIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'blocks'), where('blockerId', '==', uid), limit(100)));
    return snap.docs.map((d) => (d.data() as { blockedId: string }).blockedId);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'blocks');
  }
}

export async function toggleMuteUser(muterId: string, mutedId: string, currentlyMuted: boolean): Promise<boolean> {
  const muteId = `${muterId}_${mutedId}`;
  try {
    if (currentlyMuted) {
      await deleteDoc(doc(db, 'mutes', muteId));
      return false;
    } else {
      await setDoc(doc(db, 'mutes', muteId), {
        muterId,
        mutedId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `mutes/${muteId}`);
  }
}

export async function listMutedUserIds(uid: string): Promise<string[]> {
  try {
    const snap = await getDocs(query(collection(db, 'mutes'), where('muterId', '==', uid), limit(100)));
    return snap.docs.map((d) => (d.data() as { mutedId: string }).mutedId);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'mutes');
  }
}

export async function submitSafetyReport(params: {
  reporterId: string;
  targetType: 'post' | 'user' | 'community' | 'message';
  targetId: string;
  reason: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'reports'), {
      reporterId: params.reporterId,
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 260),
      reason: params.reason.trim().slice(0, 100),
      details: params.details.trim().slice(0, 500),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function createStory(params: {
  author: PublicUserProfile;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
}): Promise<void> {
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
  try {
    await addDoc(collection(db, 'stories'), {
      authorId: params.author.uid,
      authorUsername: params.author.username,
      authorDisplayName: params.author.displayName,
      authorAvatarUrl: params.author.avatarUrl || '',
      mediaUrl: params.mediaUrl.slice(0, 600),
      mediaType: params.mediaType,
      caption: params.caption.trim().slice(0, 240),
      createdAt: serverTimestamp(),
      expiresAt,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'stories');
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stories/${storyId}`);
  }
}

export async function listActiveStories(): Promise<StoryItem[]> {
  try {
    const nowMs = Date.now();
    const q = query(
      collection(db, 'stories'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StoryItem, 'id'>) }))
      .filter((s) => !s.expiresAt || s.expiresAt.toMillis() > nowMs)
      .sort((a, b) => (b.createdAt?.toMillis() ?? nowMs) - (a.createdAt?.toMillis() ?? nowMs));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'stories');
  }
}

// ==================== GRAVITY CIRCLES (COMMUNITIES) ====================

export async function createCommunity(params: {
  owner: PublicUserProfile;
  name: string;
  description: string;
  coverUrl?: string;
  privacy: CommunityPrivacy;
  rules: string[];
  topics: string[];
}): Promise<string> {
  const cleanName = params.name.trim().slice(0, 60);
  const communityRef = doc(collection(db, 'communities'));
  const memberRef = doc(db, 'communities', communityRef.id, 'members', params.owner.uid);
  const batch = writeBatch(db);

  batch.set(communityRef, {
    name: cleanName,
    nameLower: cleanName.toLowerCase(),
    description: params.description.trim().slice(0, 500),
    coverUrl: (params.coverUrl || '').trim().slice(0, 600),
    ownerId: params.owner.uid,
    ownerUsername: params.owner.username,
    privacy: params.privacy,
    rules: params.rules.filter(Boolean).slice(0, 10),
    topics: params.topics.filter(Boolean).slice(0, 10),
    membersCount: 1,
    postsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(memberRef, {
    communityId: communityRef.id,
    userId: params.owner.uid,
    username: params.owner.username,
    displayName: params.owner.displayName,
    avatarUrl: params.owner.avatarUrl || '',
    role: 'owner',
    joinedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return communityRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `communities/${communityRef.id}`);
  }
}

export async function joinPublicCommunity(community: Community, user: PublicUserProfile): Promise<void> {
  const memberRef = doc(db, 'communities', community.id, 'members', user.uid);
  const commRef = doc(db, 'communities', community.id);
  const batch = writeBatch(db);
  batch.set(memberRef, {
    communityId: community.id,
    userId: user.uid,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl || '',
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.update(commRef, { membersCount: increment(1) });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communities/${community.id}/members/${user.uid}`);
  }
}

export async function leaveCommunity(communityId: string, uid: string): Promise<void> {
  const memberRef = doc(db, 'communities', communityId, 'members', uid);
  const commRef = doc(db, 'communities', communityId);
  const batch = writeBatch(db);
  batch.delete(memberRef);
  batch.update(commRef, { membersCount: increment(-1) });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communities/${communityId}/members/${uid}`);
  }
}

export async function requestJoinPrivateCommunity(communityId: string, user: PublicUserProfile): Promise<void> {
  try {
    await setDoc(doc(db, 'communities', communityId, 'requests', user.uid), {
      communityId,
      userId: user.uid,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl || '',
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `communities/${communityId}/requests/${user.uid}`);
  }
}

export async function approveCommunityRequest(
  community: Community,
  request: CommunityRequest,
  owner: PublicUserProfile
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'communities', community.id, 'members', request.userId), {
    communityId: community.id,
    userId: request.userId,
    username: request.username,
    displayName: request.displayName,
    avatarUrl: request.avatarUrl || '',
    role: 'member',
    joinedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'communities', community.id, 'requests', request.userId));
  batch.update(doc(db, 'communities', community.id), { membersCount: increment(1) });

  try {
    await batch.commit();
    await createNotification({
      recipientId: request.userId,
      actor: owner,
      type: 'community_invite',
      targetId: community.id,
      targetPreview: `Approved to join ${community.name}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `communities/${community.id}/requests/${request.userId}`);
  }
}

export async function rejectCommunityRequest(communityId: string, userId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'communities', communityId, 'requests', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `communities/${communityId}/requests/${userId}`);
  }
}

export async function listCommunities(maxCount = 50): Promise<Community[]> {
  try {
    const q = query(collection(db, 'communities'), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Community, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'communities');
  }
}

export async function listCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  try {
    const q = query(
      collection(db, 'communities', communityId, 'members'),
      where('communityId', '==', communityId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CommunityMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `communities/${communityId}/members`);
  }
}

export async function listCommunityRequests(communityId: string): Promise<CommunityRequest[]> {
  try {
    const q = query(
      collection(db, 'communities', communityId, 'requests'),
      where('communityId', '==', communityId),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CommunityRequest);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `communities/${communityId}/requests`);
  }
}

export async function listCommunityPosts(communityId: string): Promise<PostItem[]> {
  try {
    const q = query(
      collection(db, 'posts'),
      where('communityId', '==', communityId),
      where('visibility', '==', 'community'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PostItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'posts');
  }
}

// ==================== MESSAGING & NOTIFICATIONS ====================

export function canonicalConversationId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export async function getOrCreateConversation(
  currentUser: PublicUserProfile,
  otherUser: PublicUserProfile
): Promise<Conversation> {
  const convId = canonicalConversationId(currentUser.uid, otherUser.uid);
  const convRef = doc(db, 'conversations', convId);
  try {
    const existing = await getDoc(convRef);
    if (existing.exists()) {
      return { id: existing.id, ...(existing.data() as Omit<Conversation, 'id'>) };
    }
    const participantIds = [currentUser.uid, otherUser.uid].sort();
    const payload = {
      participantIds,
      participantProfiles: {
        [currentUser.uid]: {
          displayName: currentUser.displayName,
          username: currentUser.username,
          avatarUrl: currentUser.avatarUrl || '',
        },
        [otherUser.uid]: {
          displayName: otherUser.displayName,
          username: otherUser.username,
          avatarUrl: otherUser.avatarUrl || '',
        },
      },
      lastMessageText: '',
      lastMessageAt: serverTimestamp(),
      lastMessageSenderId: '',
      unreadCounts: {
        [currentUser.uid]: 0,
        [otherUser.uid]: 0,
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(convRef, payload);
    const created = await getDoc(convRef);
    return { id: created.id, ...(created.data() as Omit<Conversation, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendDirectMessage(
  conversation: Conversation,
  sender: PublicUserProfile,
  text: string
): Promise<void> {
  const clean = text.trim().slice(0, 2000);
  if (!clean) return;
  const recipientId = conversation.participantIds.find((id) => id !== sender.uid);
  if (!recipientId) return;

  const msgRef = doc(collection(db, 'conversations', conversation.id, 'messages'));
  const convRef = doc(db, 'conversations', conversation.id);
  const batch = writeBatch(db);

  batch.set(msgRef, {
    conversationId: conversation.id,
    senderId: sender.uid,
    text: clean,
    readBy: [sender.uid],
    deleted: false,
    createdAt: serverTimestamp(),
  });

  const nextUnread = {
    ...conversation.unreadCounts,
    [sender.uid]: 0,
    [recipientId]: (conversation.unreadCounts?.[recipientId] || 0) + 1,
  };

  batch.update(convRef, {
    lastMessageText: clean.slice(0, 400),
    lastMessageAt: serverTimestamp(),
    lastMessageSenderId: sender.uid,
    unreadCounts: nextUnread,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await createNotification({
      recipientId,
      actor: sender,
      type: 'message',
      targetId: conversation.id,
      targetPreview: clean.slice(0, 80),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${conversation.id}/messages`);
  }
}

export async function markConversationRead(
  conversation: Conversation,
  uid: string,
  unreadMessages: DirectMessage[]
): Promise<void> {
  const batch = writeBatch(db);
  let hasWork = false;
  if ((conversation.unreadCounts?.[uid] || 0) > 0) {
    batch.update(doc(db, 'conversations', conversation.id), {
      unreadCounts: {
        ...conversation.unreadCounts,
        [uid]: 0,
      },
      updatedAt: serverTimestamp(),
    });
    hasWork = true;
  }
  for (const msg of unreadMessages) {
    if (msg.senderId !== uid && !msg.readBy.includes(uid)) {
      batch.update(doc(db, 'conversations', conversation.id, 'messages', msg.id), {
        readBy: [...msg.readBy, uid].slice(0, 2),
      });
      hasWork = true;
    }
  }
  if (!hasWork) return;
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversation.id}`);
  }
}

export async function softDeleteMessage(conversationId: string, messageId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId, 'messages', messageId), {
      deleted: true,
      text: 'This message was deleted.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversationId}/messages/${messageId}`);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notifications: NotificationItem[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const item of unread.slice(0, 50)) {
    batch.update(doc(db, 'notifications', item.id), { read: true });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export function formatRelativeTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  const ms = Date.now() - ts.toMillis();
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 45) return 'Just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  return ts.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
