/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { X } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { CommunitiesView } from './components/CommunitiesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreView } from './components/ExploreView';
import { FeedView } from './components/FeedView';
import { LayoutShell } from './components/LayoutShell';
import { MessagesView } from './components/MessagesView';
import { MyOrbitView } from './components/MyOrbitView';
import { NotificationsView } from './components/NotificationsView';
import { OrbitLogo } from './components/OrbitLogo';
import { PostComposer } from './components/PostComposer';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  getUserProfile,
  listActiveStories,
  listBlockedUserIds,
  listCommunities,
  listCommunityPosts,
  listFollowsForUser,
  listMutedUserIds,
  listRegisteredUsers,
  listUserBookmarkIds,
} from './lib/orbitService';
import type {
  AppView,
  Community,
  Conversation,
  NotificationItem,
  PostItem,
  PublicUserProfile,
  StoryItem,
} from './types/orbit';

function OrbitAppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [signupDraft, setSignupDraft] = useState<{ fullName: string; username: string } | null>(null);

  const [profileLoading, setProfileLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicUserProfile | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showComposerModal, setShowComposerModal] = useState(false);

  const [activeView, setActiveView] = useState<AppView>('home');
  const [viewedProfileUid, setViewedProfileUid] = useState<string | null>(null);
  const [viewedProfileExtra, setViewedProfileExtra] = useState<PublicUserProfile | null>(null);
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const [exploreQuery, setExploreQuery] = useState('');
  const [messageRecipientUid, setMessageRecipientUid] = useState<string | null>(null);

  // Real Firestore records
  const [allUsers, setAllUsers] = useState<PublicUserProfile[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<string[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [followerIds, setFollowerIds] = useState<string[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);

  const loadCurrentProfile = useCallback(async (user: FirebaseUser) => {
    setProfileLoading(true);
    try {
      const profile = await getUserProfile(user.uid);
      setCurrentUser(profile);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        await loadCurrentProfile(user);
      } else {
        setCurrentUser(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [loadCurrentProfile]);

  const refreshSafety = useCallback(async () => {
    if (!currentUser) return;
    const [blocked, muted] = await Promise.all([
      listBlockedUserIds(currentUser.uid),
      listMutedUserIds(currentUser.uid),
    ]);
    setBlockedIds(blocked);
    setMutedIds(muted);
  }, [currentUser?.uid]);

  const refreshAllData = useCallback(async () => {
    if (!firebaseUser || !firebaseUser.emailVerified || !currentUser) return;
    setFeedLoading(true);
    try {
      const [
        freshSelf,
        usersList,
        communitiesList,
        follows,
        bookmarks,
        blocked,
        muted,
        activeStories,
      ] = await Promise.all([
        getUserProfile(currentUser.uid),
        listRegisteredUsers(60),
        listCommunities(50),
        listFollowsForUser(currentUser.uid),
        listUserBookmarkIds(currentUser.uid),
        listBlockedUserIds(currentUser.uid),
        listMutedUserIds(currentUser.uid),
        listActiveStories(),
      ]);

      if (freshSelf) {
        setCurrentUser(freshSelf);
      }
      setAllUsers(usersList);
      setCommunities(communitiesList);
      setFollowingIds(follows.followingIds);
      setFollowerIds(follows.followerIds);
      setBookmarkedIds(bookmarks);
      setBlockedIds(blocked);
      setMutedIds(muted);
      setStories(activeStories);

      // Determine joined Gravity Circles for current user
      const membershipChecks = await Promise.all(
        communitiesList.map(async (c) => {
          try {
            const snap = await getDoc(doc(db, 'communities', c.id, 'members', currentUser.uid));
            return snap.exists() ? c.id : null;
          } catch {
            return null;
          }
        })
      );
      const joinedIds = membershipChecks.filter((id): id is string => Boolean(id));
      setJoinedCommunityIds(joinedIds);

      // Fetch posts using rule-provable queries (public, own, joined circles, followed private users)
      const postMap = new Map<string, PostItem>();

      const [publicSnap, ownSnap] = await Promise.all([
        getDocs(query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(60))),
        getDocs(query(collection(db, 'posts'), where('authorId', '==', currentUser.uid), limit(40))),
      ]);

      for (const d of publicSnap.docs) {
        postMap.set(d.id, { id: d.id, ...(d.data() as Omit<PostItem, 'id'>) });
      }
      for (const d of ownSnap.docs) {
        postMap.set(d.id, { id: d.id, ...(d.data() as Omit<PostItem, 'id'>) });
      }

      if (joinedIds.length > 0) {
        const commResults = await Promise.allSettled(
          joinedIds.slice(0, 15).map((cid) => listCommunityPosts(cid))
        );
        for (const res of commResults) {
          if (res.status === 'fulfilled') {
            for (const p of res.value) {
              postMap.set(p.id, p);
            }
          }
        }
      }

      if (follows.followingIds.length > 0) {
        const followerPostResults = await Promise.allSettled(
          follows.followingIds.slice(0, 15).map((fid) =>
            getDocs(
              query(
                collection(db, 'posts'),
                where('authorId', '==', fid),
                where('visibility', '==', 'followers'),
                limit(15)
              )
            )
          )
        );
        for (const res of followerPostResults) {
          if (res.status === 'fulfilled') {
            for (const d of res.value.docs) {
              postMap.set(d.id, { id: d.id, ...(d.data() as Omit<PostItem, 'id'>) });
            }
          }
        }
      }

      const sortedPosts = Array.from(postMap.values()).sort(
        (a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now())
      );
      setPosts(sortedPosts);
    } finally {
      setFeedLoading(false);
    }
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, currentUser?.uid]);

  useEffect(() => {
    if (firebaseUser && firebaseUser.emailVerified && currentUser) {
      void refreshAllData();
    }
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, currentUser?.uid, refreshAllData]);

  // Real-time Conversations & Notifications listeners
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !currentUser) {
      setConversations([]);
      setNotifications([]);
      return;
    }

    const convQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', currentUser.uid),
      limit(50)
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Conversation, 'id'>) }))
          .sort(
            (a, b) =>
              (b.lastMessageAt?.toMillis() ?? Date.now()) -
              (a.lastMessageAt?.toMillis() ?? Date.now())
          );
        setConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    const notifQuery = query(
      collection(db, 'notifications'),
      where('recipientId', '==', currentUser.uid),
      limit(50)
    );
    const unsubNotifs = onSnapshot(
      notifQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          .sort(
            (a, b) =>
              (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now())
          );
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      unsubConvs();
      unsubNotifs();
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, currentUser?.uid]);

  const joinedCommunities = useMemo(
    () => communities.filter((c) => joinedCommunityIds.includes(c.id)),
    [communities, joinedCommunityIds]
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const unreadMessages = useMemo(() => {
    if (!currentUser) return 0;
    return conversations.reduce(
      (sum, c) => sum + (c.unreadCounts?.[currentUser.uid] || 0),
      0
    );
  }, [conversations, currentUser]);

  const handleOpenProfile = useCallback(
    async (uid: string) => {
      setViewedProfileUid(uid);
      setActiveView('profile');
      if (currentUser && uid === currentUser.uid) {
        setViewedProfileExtra(null);
        return;
      }
      const existing = allUsers.find((u) => u.uid === uid);
      if (existing) {
        setViewedProfileExtra(null);
      } else {
        const loaded = await getUserProfile(uid);
        setViewedProfileExtra(loaded);
      }
    },
    [allUsers, currentUser]
  );

  const handleOpenCommunity = useCallback((communityId: string) => {
    setSelectedCommunityId(communityId);
    setActiveView('circles');
  }, []);

  const handleSelectHashtag = useCallback((tag: string) => {
    setExploreQuery(tag.startsWith('#') ? tag : `#${tag}`);
    setActiveView('explore');
  }, []);

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7FB] flex flex-col items-center justify-center p-6">
        <div className="mb-4">
          <OrbitLogo size={40} />
        </div>
        <p className="font-display text-sm font-semibold text-[#17151D]">Loading ORBIT</p>
        <p className="text-xs text-[#777381] mt-1">Preparing your universe...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <AuthScreen
        pendingVerificationUser={null}
        onVerificationComplete={async () => {}}
        onPrefillFromSignup={(draft) => setSignupDraft(draft)}
      />
    );
  }

  if (!firebaseUser.emailVerified) {
    return (
      <AuthScreen
        pendingVerificationUser={firebaseUser}
        onVerificationComplete={async () => {
          await loadCurrentProfile(firebaseUser);
        }}
        onPrefillFromSignup={(draft) => setSignupDraft(draft)}
      />
    );
  }

  if (!currentUser) {
    return (
      <ProfileSetupModal
        firebaseUser={firebaseUser}
        existingProfile={null}
        signupDraft={signupDraft}
        isFirstTimeSetup={true}
        onComplete={(profile) => {
          setCurrentUser(profile);
          setSignupDraft(null);
        }}
      />
    );
  }

  const viewedProfile =
    viewedProfileUid && viewedProfileUid !== currentUser.uid
      ? allUsers.find((u) => u.uid === viewedProfileUid) || viewedProfileExtra || currentUser
      : currentUser;

  return (
    <LayoutShell
      currentUser={currentUser}
      activeView={activeView}
      unreadNotifications={unreadNotifications}
      unreadMessages={unreadMessages}
      allUsers={allUsers}
      posts={posts}
      communities={communities}
      followingIds={followingIds}
      blockedIds={blockedIds}
      onNavigate={(view) => {
        if (view !== 'circles') setSelectedCommunityId(null);
        setActiveView(view);
      }}
      onOpenProfile={(uid) => void handleOpenProfile(uid)}
      onOpenCommunity={handleOpenCommunity}
      onOpenComposerModal={() => setShowComposerModal(true)}
      onSelectHashtag={handleSelectHashtag}
      onRefresh={refreshAllData}
    >
      {activeView === 'home' && (
        <FeedView
          currentUser={currentUser}
          posts={posts}
          stories={stories}
          followingIds={followingIds}
          joinedCommunities={joinedCommunities}
          bookmarkedIds={bookmarkedIds}
          blockedIds={blockedIds}
          mutedIds={mutedIds}
          loading={feedLoading}
          onRefresh={refreshAllData}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onOpenCommunity={handleOpenCommunity}
          onSelectHashtag={handleSelectHashtag}
          onNavigateExplore={() => setActiveView('explore')}
        />
      )}

      {activeView === 'explore' && (
        <ExploreView
          currentUser={currentUser}
          users={allUsers}
          posts={posts}
          communities={communities}
          followingIds={followingIds}
          bookmarkedIds={bookmarkedIds}
          blockedIds={blockedIds}
          initialQuery={exploreQuery}
          onClearInitialQuery={() => setExploreQuery('')}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onOpenCommunity={handleOpenCommunity}
          onRefresh={refreshAllData}
        />
      )}

      {activeView === 'my-orbit' && (
        <MyOrbitView
          centerUser={currentUser}
          allUsers={allUsers}
          followerIds={followerIds}
          followingIds={followingIds}
          joinedCommunities={joinedCommunities}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onOpenCommunity={handleOpenCommunity}
          onSelectInterest={handleSelectHashtag}
          onNavigateExplore={() => setActiveView('explore')}
        />
      )}

      {activeView === 'circles' && (
        <CommunitiesView
          currentUser={currentUser}
          communities={communities}
          joinedCommunityIds={joinedCommunityIds}
          bookmarkedIds={bookmarkedIds}
          selectedCommunityId={selectedCommunityId}
          onSelectCommunity={setSelectedCommunityId}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onRefresh={refreshAllData}
        />
      )}

      {activeView === 'messages' && (
        <MessagesView
          currentUser={currentUser}
          allUsers={allUsers}
          conversations={conversations}
          blockedIds={blockedIds}
          initialRecipientUid={messageRecipientUid}
          onClearInitialRecipient={() => setMessageRecipientUid(null)}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onRefreshSafety={refreshSafety}
        />
      )}

      {activeView === 'notifications' && (
        <NotificationsView
          notifications={notifications}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onOpenMessages={() => setActiveView('messages')}
          onOpenCommunity={handleOpenCommunity}
        />
      )}

      {activeView === 'profile' && (
        <ProfileView
          profile={viewedProfile}
          currentUser={currentUser}
          allUsers={allUsers}
          posts={posts}
          communities={communities}
          bookmarkedIds={bookmarkedIds}
          followingIds={followingIds}
          blockedIds={blockedIds}
          mutedIds={mutedIds}
          onEditProfile={() => setShowEditProfile(true)}
          onMessageUser={(uid) => {
            setMessageRecipientUid(uid);
            setActiveView('messages');
          }}
          onOpenProfile={(uid) => void handleOpenProfile(uid)}
          onOpenCommunity={handleOpenCommunity}
          onSelectInterest={handleSelectHashtag}
          onRefresh={refreshAllData}
        />
      )}

      {activeView === 'settings' && (
        <SettingsView
          currentUser={currentUser}
          allUsers={allUsers}
          blockedIds={blockedIds}
          mutedIds={mutedIds}
          userEmail={firebaseUser.email || ''}
          onEditProfile={() => setShowEditProfile(true)}
          onRefresh={refreshAllData}
        />
      )}

      {showEditProfile && (
        <ProfileSetupModal
          firebaseUser={firebaseUser}
          existingProfile={currentUser}
          isFirstTimeSetup={false}
          onComplete={(updated) => {
            setCurrentUser(updated);
            setShowEditProfile(false);
            void refreshAllData();
          }}
          onClose={() => setShowEditProfile(false)}
        />
      )}

      {showComposerModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#EAE7EF]">
              <h2 className="font-display text-sm font-semibold text-[#17151D]">
                Create a post
              </h2>
              <button
                type="button"
                onClick={() => setShowComposerModal(false)}
                aria-label="Close composer"
                className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 bg-[#F8F7FB]">
              <PostComposer
                currentUser={currentUser}
                joinedCommunities={joinedCommunities}
                onPostCreated={async () => {
                  setShowComposerModal(false);
                  await refreshAllData();
                }}
              />
            </div>
          </div>
        </div>
      )}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrbitAppContent />
    </ErrorBoundary>
  );
}
