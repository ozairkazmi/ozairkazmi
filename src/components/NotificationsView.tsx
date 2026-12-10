import React from 'react';
import { Bell, CheckCheck, Heart, MessageCircle, Trash2, UserPlus, Users, Mail } from 'lucide-react';
import {
  deleteNotification,
  formatRelativeTime,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/orbitService';
import type { NotificationItem, NotificationType } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onOpenProfile: (uid: string) => void;
  onOpenMessages: () => void;
  onOpenCommunity: (id: string) => void;
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'follow':
      return <UserPlus size={15} className="text-[#7251C7]" />;
    case 'like':
      return <Heart size={15} className="text-[#7251C7]" />;
    case 'comment':
    case 'reply':
    case 'mention':
      return <MessageCircle size={15} className="text-[#7251C7]" />;
    case 'community_invite':
      return <Users size={15} className="text-[#7251C7]" />;
    case 'message':
      return <Mail size={15} className="text-[#7251C7]" />;
  }
}

function getNotificationActionText(type: NotificationType): string {
  switch (type) {
    case 'follow':
      return 'started following you';
    case 'like':
      return 'liked your post';
    case 'comment':
      return 'commented on your post';
    case 'reply':
      return 'replied to your comment';
    case 'mention':
      return 'mentioned you';
    case 'community_invite':
      return 'updated your Gravity Circle membership';
    case 'message':
      return 'sent you a message';
  }
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onOpenProfile,
  onOpenMessages,
  onOpenCommunity,
}) => {
  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.read) {
      await markNotificationRead(item.id);
    }
    if (item.type === 'message') {
      onOpenMessages();
    } else if (item.type === 'community_invite' && item.targetId) {
      onOpenCommunity(item.targetId);
    } else {
      onOpenProfile(item.actorId);
    }
  };

  return (
    <div className="bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EAE7EF] flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#17151D]">Notifications</h1>
          <p className="text-xs text-[#777381]">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'Real-time activity across your Orbit.'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllNotificationsRead(notifications)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#EAE7EF] text-xs font-medium text-[#17151D] hover:bg-[#F8F7FB]"
          >
            <CheckCheck size={14} className="text-[#7251C7]" />
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="p-12 text-center">
          <Bell size={28} className="text-[#7251C7] mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-[#17151D] mb-1">
            You&apos;re all caught up.
          </h2>
          <p className="text-xs text-[#777381] max-w-xs mx-auto">
            Notifications for real follows, likes, comments, replies, and messages appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#EAE7EF]">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={`px-5 py-4 flex items-start justify-between gap-3 transition-colors ${
                item.read ? 'bg-white' : 'bg-[#EEE8FC]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => void handleOpenNotification(item)}
                className="flex items-start gap-3 flex-1 min-w-0 text-left"
              >
                <OrbitAvatar src={item.actorAvatarUrl} name={item.actorDisplayName} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm text-[#17151D] flex-wrap">
                    {getNotificationIcon(item.type)}
                    <span className="font-semibold">{item.actorDisplayName}</span>
                    <span className="text-[#777381] text-xs">
                      {getNotificationActionText(item.type)}
                    </span>
                    <span className="text-xs text-[#777381] tabular-nums">
                      · {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  {item.targetPreview && (
                    <p className="text-xs text-[#777381] mt-1 truncate">{item.targetPreview}</p>
                  )}
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                {!item.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(item.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#7251C7] hover:bg-[#EEE8FC]"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void deleteNotification(item.id)}
                  aria-label="Delete notification"
                  className="p-1.5 rounded-lg text-[#777381] hover:text-red-600 hover:bg-red-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
