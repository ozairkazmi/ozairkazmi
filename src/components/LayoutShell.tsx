import React from 'react';
import {
  Bell,
  Compass,
  Home,
  Mail,
  Orbit,
  Plus,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { toggleFollowUser } from '../lib/orbitService';
import type { AppView, Community, PostItem, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar, OrbitLogo } from './OrbitLogo';

interface LayoutShellProps {
  currentUser: PublicUserProfile;
  activeView: AppView;
  unreadNotifications: number;
  unreadMessages: number;
  allUsers: PublicUserProfile[];
  posts: PostItem[];
  communities: Community[];
  followingIds: string[];
  blockedIds: string[];
  onNavigate: (view: AppView) => void;
  onOpenProfile: (uid: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onOpenComposerModal: () => void;
  onSelectHashtag: (tag: string) => void;
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

export const LayoutShell: React.FC<LayoutShellProps> = ({
  currentUser,
  activeView,
  unreadNotifications,
  unreadMessages,
  allUsers,
  posts,
  communities,
  followingIds,
  blockedIds,
  onNavigate,
  onOpenProfile,
  onOpenCommunity,
  onOpenComposerModal,
  onSelectHashtag,
  onRefresh,
  children,
}) => {
  const blockedSet = new Set(blockedIds);
  const suggestedUsers = allUsers
    .filter(
      (u) =>
        u.uid !== currentUser.uid &&
        !followingIds.includes(u.uid) &&
        !blockedSet.has(u.uid)
    )
    .slice(0, 4);

  const recommendedCommunities = communities.slice(0, 3);

  const trendingTagsMap = new Map<string, number>();
  for (const p of posts) {
    for (const h of p.hashtags) {
      trendingTagsMap.set(h, (trendingTagsMap.get(h) || 0) + 1);
    }
  }
  const trendingTopics = Array.from(trendingTagsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const navItems: Array<{
    id: AppView;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: <Home size={19} /> },
    { id: 'explore', label: 'Explore', icon: <Compass size={19} /> },
    { id: 'my-orbit', label: 'My Orbit', icon: <Orbit size={19} /> },
    { id: 'circles', label: 'Gravity Circles', icon: <Users size={19} /> },
    {
      id: 'messages',
      label: 'Messages',
      icon: <Mail size={19} />,
      badge: unreadMessages,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell size={19} />,
      badge: unreadNotifications,
    },
    { id: 'profile', label: 'Profile', icon: <User size={19} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={19} /> },
  ];

  const mobileTabs: Array<{ id: AppView; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: 'Home', icon: <Home size={20} /> },
    { id: 'explore', label: 'Explore', icon: <Compass size={20} /> },
    { id: 'my-orbit', label: 'My Orbit', icon: <Orbit size={20} /> },
    { id: 'circles', label: 'Circles', icon: <Users size={20} /> },
    {
      id: 'messages',
      label: 'Messages',
      icon: <Mail size={20} />,
      badge: unreadMessages,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7FB] text-[#17151D]">
      {/* Mobile Compact Header (<= 56px, well within 15% cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 bg-white/95 backdrop-blur-md border-b border-[#EAE7EF] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 shrink-0"
        >
          <OrbitLogo size={26} />
          <span className="font-display text-base font-bold tracking-tight text-[#17151D]">
            ORBIT
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            aria-label="Search ORBIT"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#777381] hover:text-[#17151D]"
          >
            <Search size={19} />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            aria-label="Notifications"
            className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#777381] hover:text-[#17151D]"
          >
            <Bell size={19} />
            {unreadNotifications > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#7251C7]" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenComposerModal}
            aria-label="Create post"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7251C7]"
          >
            <Plus size={20} />
          </button>
          <OrbitAvatar
            src={currentUser.avatarUrl}
            name={currentUser.displayName}
            size="xs"
            onClick={() => onOpenProfile(currentUser.uid)}
          />
        </div>
      </header>

      {/* Main 3-Column Desktop Shell */}
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col sticky top-6 bg-white border border-[#EAE7EF] rounded-2xl p-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 px-3 py-2 mb-4 text-left"
          >
            <OrbitLogo size={30} />
            <span className="font-display text-lg font-bold tracking-tight text-[#17151D]">
              ORBIT
            </span>
          </button>

          <nav className="space-y-1 flex-1">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'profile') {
                      onOpenProfile(currentUser.uid);
                    } else {
                      onNavigate(item.id);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#EEE8FC] text-[#7251C7]'
                      : 'text-[#17151D] hover:bg-[#F8F7FB]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#7251C7] text-white text-[11px] font-semibold tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenComposerModal}
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#7251C7] text-white text-sm font-medium hover:bg-[#5F41AF] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus size={17} />
            Create Post
          </button>

          <button
            type="button"
            onClick={() => onOpenProfile(currentUser.uid)}
            className="mt-4 pt-4 border-t border-[#EAE7EF] flex items-center gap-3 px-1 text-left group"
          >
            <OrbitAvatar src={currentUser.avatarUrl} name={currentUser.displayName} size="sm" orbitRing />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#17151D] truncate group-hover:text-[#7251C7]">
                {currentUser.displayName}
              </p>
              <p className="text-[11px] text-[#777381] truncate">@{currentUser.username}</p>
            </div>
          </button>
        </aside>

        {/* Central Content Column */}
        <main className="lg:col-span-6 min-w-0">{children}</main>

        {/* Right Discovery Sidebar */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col gap-5 sticky top-6">
          {/* Suggested Connections */}
          <div className="bg-white border border-[#EAE7EF] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-[#17151D]">
                People on ORBIT
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="text-xs text-[#7251C7] hover:underline"
              >
                See all
              </button>
            </div>

            {suggestedUsers.length === 0 ? (
              <p className="text-xs text-[#777381] leading-relaxed">
                New registered members you do not follow yet will appear here.
              </p>
            ) : (
              <div className="space-y-3">
                {suggestedUsers.map((person) => (
                  <div key={person.uid} className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenProfile(person.uid)}
                      className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                    >
                      <OrbitAvatar src={person.avatarUrl} name={person.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#17151D] truncate hover:text-[#7251C7]">
                          {person.displayName}
                        </p>
                        <p className="text-[11px] text-[#777381] truncate">@{person.username}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleFollowUser(currentUser, person.uid, false);
                        await onRefresh();
                      }}
                      className="px-3 py-1 rounded-lg bg-[#EEE8FC] text-[#7251C7] text-xs font-medium hover:bg-[#E2D6FA] shrink-0"
                    >
                      Follow
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Trending Topics from Real Posts */}
          <div className="bg-white border border-[#EAE7EF] rounded-2xl p-4">
            <h2 className="font-display text-sm font-semibold text-[#17151D] mb-3">
              Trending topics
            </h2>
            {trendingTopics.length === 0 ? (
              <p className="text-xs text-[#777381] leading-relaxed">
                Hashtags from active posts will appear here as discussions grow.
              </p>
            ) : (
              <div className="space-y-2.5">
                {trendingTopics.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectHashtag(tag)}
                    className="w-full flex items-center justify-between text-left group"
                  >
                    <span className="text-xs font-medium text-[#17151D] group-hover:text-[#7251C7]">
                      #{tag}
                    </span>
                    <span className="text-[11px] text-[#777381] tabular-nums">
                      {count} {count === 1 ? 'post' : 'posts'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Recommended Gravity Circles */}
          <div className="bg-white border border-[#EAE7EF] rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-[#17151D]">
                Gravity Circles
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('circles')}
                className="text-xs text-[#7251C7] hover:underline"
              >
                Explore
              </button>
            </div>

            {recommendedCommunities.length === 0 ? (
              <p className="text-xs text-[#777381] leading-relaxed">
                No Gravity Circles yet. Start a community around an interest you care about.
              </p>
            ) : (
              <div className="space-y-3">
                {recommendedCommunities.map((circle) => (
                  <button
                    key={circle.id}
                    type="button"
                    onClick={() => onOpenCommunity(circle.id)}
                    className="w-full text-left group"
                  >
                    <p className="text-xs font-semibold text-[#17151D] group-hover:text-[#7251C7] truncate">
                      {circle.name}
                    </p>
                    <p className="text-[11px] text-[#777381] tabular-nums">
                      {circle.membersCount} members · {circle.privacy}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile 5-Item Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-15 bg-white/95 backdrop-blur-md border-t border-[#EAE7EF] grid grid-cols-5 items-center"
      >
        {mobileTabs.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-[#7251C7]' : 'text-[#777381]'
              }`}
            >
              {item.icon}
              <span className="text-[10px] font-medium mt-0.5 whitespace-nowrap">
                {item.label}
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute top-1.5 right-4 w-2 h-2 rounded-full bg-[#7251C7]" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
