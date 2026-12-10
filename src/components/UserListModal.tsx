import React from 'react';
import { X } from 'lucide-react';
import type { PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface UserListModalProps {
  title: string;
  users: PublicUserProfile[];
  emptyMessage: string;
  onSelectUser: (uid: string) => void;
  onClose: () => void;
}

export const UserListModal: React.FC<UserListModalProps> = ({
  title,
  users,
  emptyMessage,
  onSelectUser,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE7EF]">
          <h3 className="font-display text-base font-semibold text-[#17151D]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#EAE7EF]">
          {users.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#777381]">{emptyMessage}</div>
          ) : (
            users.map((u) => (
              <button
                key={u.uid}
                type="button"
                onClick={() => {
                  onSelectUser(u.uid);
                  onClose();
                }}
                className="w-full px-5 py-3.5 flex items-center gap-3 hover:bg-[#F8F7FB] text-left transition-colors"
              >
                <OrbitAvatar src={u.avatarUrl} name={u.displayName} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#17151D] truncate">{u.displayName}</p>
                  <p className="text-xs text-[#777381] truncate">@{u.username}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
