import React, { useMemo, useState } from 'react';
import { Compass, Sparkles, Users } from 'lucide-react';
import type { Community, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface MyOrbitViewProps {
  centerUser: PublicUserProfile;
  allUsers: PublicUserProfile[];
  followerIds: string[];
  followingIds: string[];
  joinedCommunities: Community[];
  onOpenProfile: (uid: string) => void;
  onOpenCommunity: (communityId: string) => void;
  onSelectInterest: (interest: string) => void;
  onNavigateExplore?: () => void;
  compact?: boolean;
}

type OrbitLayer = 'all' | 'people' | 'circles' | 'interests';

interface OrbitNode {
  id: string;
  label: string;
  sublabel: string;
  kind: 'person' | 'circle' | 'interest';
  avatarUrl?: string;
  ring: 1 | 2 | 3;
  angleDeg: number;
  onClick: () => void;
}

export const MyOrbitView: React.FC<MyOrbitViewProps> = ({
  centerUser,
  allUsers,
  followerIds,
  followingIds,
  joinedCommunities,
  onOpenProfile,
  onOpenCommunity,
  onSelectInterest,
  onNavigateExplore,
  compact = false,
}) => {
  const [layer, setLayer] = useState<OrbitLayer>('all');

  const userMap = useMemo(() => {
    const m = new Map<string, PublicUserProfile>();
    for (const u of allUsers) m.set(u.uid, u);
    return m;
  }, [allUsers]);

  const connectedPeople = useMemo(() => {
    const ids = Array.from(new Set([...followingIds, ...followerIds])).filter(
      (id) => id !== centerUser.uid
    );
    return ids
      .map((id) => ({
        id,
        profile: userMap.get(id),
        relation:
          followingIds.includes(id) && followerIds.includes(id)
            ? 'Mutual orbit'
            : followingIds.includes(id)
              ? 'Following'
              : 'Follower',
      }))
      .filter((x) => Boolean(x.profile));
  }, [followingIds, followerIds, centerUser.uid, userMap]);

  const nodes = useMemo<OrbitNode[]>(() => {
    const list: OrbitNode[] = [];

    if (layer === 'all' || layer === 'people') {
      const slice = connectedPeople.slice(0, 10);
      slice.forEach((p, idx) => {
        if (!p.profile) return;
        list.push({
          id: `person-${p.id}`,
          label: p.profile.displayName,
          sublabel: p.relation,
          kind: 'person',
          avatarUrl: p.profile.avatarUrl,
          ring: 1,
          angleDeg: (360 / Math.max(1, slice.length)) * idx - 90,
          onClick: () => onOpenProfile(p.id),
        });
      });
    }

    if (layer === 'all' || layer === 'circles') {
      const slice = joinedCommunities.slice(0, 8);
      slice.forEach((c, idx) => {
        list.push({
          id: `circle-${c.id}`,
          label: c.name,
          sublabel: `${c.membersCount} members`,
          kind: 'circle',
          ring: 2,
          angleDeg: (360 / Math.max(1, slice.length)) * idx - 45,
          onClick: () => onOpenCommunity(c.id),
        });
      });
    }

    if (layer === 'all' || layer === 'interests') {
      const slice = centerUser.interests.slice(0, 10);
      slice.forEach((interest, idx) => {
        list.push({
          id: `interest-${interest}`,
          label: interest,
          sublabel: 'Interest',
          kind: 'interest',
          ring: 3,
          angleDeg: (360 / Math.max(1, slice.length)) * idx,
          onClick: () => onSelectInterest(interest),
        });
      });
    }

    return list;
  }, [layer, connectedPeople, joinedCommunities, centerUser.interests, onOpenProfile, onOpenCommunity, onSelectInterest]);

  const hasAnyConnections =
    connectedPeople.length > 0 || joinedCommunities.length > 0 || centerUser.interests.length > 0;

  return (
    <div className="bg-white border border-[#EAE7EF] rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#17151D]">
            {compact ? `${centerUser.displayName.split(' ')[0]}'s Orbit` : 'My Orbit'}
          </h2>
          <p className="text-xs text-[#777381]">
            Interactive map of real followers, following, Gravity Circles, and interests.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F8F7FB] border border-[#EAE7EF] rounded-xl">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'people', label: 'People' },
              { id: 'circles', label: 'Circles' },
              { id: 'interests', label: 'Interests' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLayer(item.id)}
              className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                layer === item.id
                  ? 'bg-white text-[#17151D] shadow-xs'
                  : 'text-[#777381] hover:text-[#17151D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {!hasAnyConnections ? (
        <div className="py-12 text-center border border-dashed border-[#EAE7EF] rounded-2xl bg-[#F8F7FB]">
          <Sparkles size={28} className="text-[#7251C7] mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#17151D] mb-1">
            Your universe is waiting.
          </h3>
          <p className="text-xs text-[#777381] max-w-sm mx-auto mb-5 leading-relaxed">
            Connect with people, join a Gravity Circle, or add interests to your profile to build your Orbit.
          </p>
          {onNavigateExplore && (
            <button
              type="button"
              onClick={onNavigateExplore}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
            >
              <Compass size={15} />
              Discover connections
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Interactive Orbital Map Canvas */}
          <div className="relative w-full aspect-square max-w-[540px] mx-auto bg-[#F8F7FB]/50 border border-[#EAE7EF] rounded-2xl overflow-hidden flex items-center justify-center">
            <svg
              viewBox="0 0 500 500"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <circle cx="250" cy="250" r="95" fill="none" stroke="#EAE7EF" strokeWidth="1.25" />
              <circle
                cx="250"
                cy="250"
                r="155"
                fill="none"
                stroke="#DFDBE8"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <circle cx="250" cy="250" r="210" fill="none" stroke="#EAE7EF" strokeWidth="1.25" />
            </svg>

            {/* Center Profile Anchor */}
            <button
              type="button"
              onClick={() => onOpenProfile(centerUser.uid)}
              className="relative z-10 flex flex-col items-center group"
            >
              <OrbitAvatar
                src={centerUser.avatarUrl}
                name={centerUser.displayName}
                size={compact ? 'md' : 'lg'}
                orbitRing
              />
              <span className="mt-1.5 px-2.5 py-0.5 rounded-lg bg-white border border-[#EAE7EF] text-[11px] font-semibold text-[#17151D] shadow-2xs group-hover:border-[#7251C7]">
                @{centerUser.username}
              </span>
            </button>

            {/* Orbital Nodes */}
            {nodes.map((node) => {
              const radiusPct = node.ring === 1 ? 19 : node.ring === 2 ? 31 : 42;
              const rad = (node.angleDeg * Math.PI) / 180;
              const leftPct = 50 + radiusPct * Math.cos(rad);
              const topPct = 50 + radiusPct * Math.sin(rad);

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={node.onClick}
                  style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  title={`${node.label} · ${node.sublabel}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group flex flex-col items-center focus:outline-none"
                >
                  {node.kind === 'person' ? (
                    <div className="transition-transform duration-150 group-hover:scale-110">
                      <OrbitAvatar src={node.avatarUrl} name={node.label} size="xs" />
                    </div>
                  ) : node.kind === 'circle' ? (
                    <div className="w-7 h-7 rounded-full bg-[#EEE8FC] border border-[#7251C7]/40 text-[#7251C7] flex items-center justify-center transition-transform duration-150 group-hover:scale-110">
                      <Users size={13} />
                    </div>
                  ) : (
                    <div className="w-3 h-3 rounded-full bg-[#7251C7] ring-4 ring-[#EEE8FC] transition-transform duration-150 group-hover:scale-125" />
                  )}
                  <span className="mt-1 px-2 py-0.5 rounded-md bg-white/95 border border-[#EAE7EF] text-[10px] font-medium text-[#17151D] max-w-[92px] truncate shadow-2xs group-hover:border-[#7251C7] group-hover:text-[#7251C7]">
                    {node.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clickable Summary Lists */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-[#EAE7EF]">
            <div>
              <h3 className="font-display text-xs font-semibold text-[#17151D] mb-2">
                Connections ({connectedPeople.length})
              </h3>
              {connectedPeople.length === 0 ? (
                <p className="text-xs text-[#777381]">No followers or following yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {connectedPeople.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onOpenProfile(p.id)}
                      className="w-full flex items-center justify-between text-left text-xs py-1 hover:text-[#7251C7]"
                    >
                      <span className="font-medium text-[#17151D] truncate">{p.profile?.displayName}</span>
                      <span className="text-[#777381] shrink-0 ml-2">{p.relation}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-[#17151D] mb-2">
                Gravity Circles ({joinedCommunities.length})
              </h3>
              {joinedCommunities.length === 0 ? (
                <p className="text-xs text-[#777381]">No joined circles yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {joinedCommunities.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenCommunity(c.id)}
                      className="w-full flex items-center justify-between text-left text-xs py-1 hover:text-[#7251C7]"
                    >
                      <span className="font-medium text-[#17151D] truncate">{c.name}</span>
                      <span className="text-[#777381] shrink-0 ml-2 tabular-nums">
                        {c.membersCount}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold text-[#17151D] mb-2">
                Interests ({centerUser.interests.length})
              </h3>
              {centerUser.interests.length === 0 ? (
                <p className="text-xs text-[#777381]">No interests selected yet.</p>
              ) : (
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs">
                  {centerUser.interests.map((interest, idx) => (
                    <React.Fragment key={interest}>
                      <button
                        type="button"
                        onClick={() => onSelectInterest(interest)}
                        className="text-[#7251C7] hover:underline font-medium"
                      >
                        {interest}
                      </button>
                      {idx < centerUser.interests.length - 1 && (
                        <span className="text-[#777381]" aria-hidden="true">·</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
