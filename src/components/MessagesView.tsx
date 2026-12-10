import React, { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Ban,
  Check,
  CheckCheck,
  Flag,
  MessageSquarePlus,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatRelativeTime,
  getOrCreateConversation,
  markConversationRead,
  sendDirectMessage,
  softDeleteMessage,
  toggleBlockUser,
} from '../lib/orbitService';
import type { Conversation, DirectMessage, PublicUserProfile } from '../types/orbit';
import { OrbitAvatar } from './OrbitLogo';
import { ReportModal } from './ReportModal';

interface MessagesViewProps {
  currentUser: PublicUserProfile;
  allUsers: PublicUserProfile[];
  conversations: Conversation[];
  blockedIds: string[];
  initialRecipientUid?: string | null;
  onClearInitialRecipient?: () => void;
  onOpenProfile: (uid: string) => void;
  onRefreshSafety: () => Promise<void>;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  currentUser,
  allUsers,
  conversations,
  blockedIds,
  initialRecipientUid,
  onClearInitialRecipient,
  onOpenProfile,
  onRefreshSafety,
}) => {
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ id: string; label: string } | null>(null);

  const blockedSet = new Set(blockedIds);

  useEffect(() => {
    if (!initialRecipientUid || initialRecipientUid === currentUser.uid) return;
    const other = allUsers.find((u) => u.uid === initialRecipientUid);
    if (!other) return;
    void getOrCreateConversation(currentUser, other).then((conv) => {
      setSelectedConvId(conv.id);
      onClearInitialRecipient?.();
    });
  }, [initialRecipientUid, allUsers, currentUser, onClearInitialRecipient]);

  const activeConversation = conversations.find((c) => c.id === selectedConvId) || null;
  const otherUid = activeConversation?.participantIds.find((id) => id !== currentUser.uid) || '';
  const otherSummary = activeConversation?.participantProfiles?.[otherUid];

  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }
    const path = `conversations/${activeConversation.id}/messages`;
    const q = query(
      collection(db, 'conversations', activeConversation.id, 'messages'),
      where('conversationId', '==', activeConversation.id),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DirectMessage, 'id'>),
          }))
          .sort((a, b) => (a.createdAt?.toMillis() ?? Date.now()) - (b.createdAt?.toMillis() ?? Date.now()));
        setMessages(list);
        const unread = list.filter(
          (m) => m.senderId !== currentUser.uid && !m.readBy.includes(currentUser.uid)
        );
        if (unread.length > 0 || (activeConversation.unreadCounts?.[currentUser.uid] || 0) > 0) {
          void markConversationRead(activeConversation, currentUser.uid, unread);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [activeConversation?.id, currentUser.uid]);

  const filteredConversations = conversations.filter((conv) => {
    const peerId = conv.participantIds.find((id) => id !== currentUser.uid) || '';
    if (blockedSet.has(peerId)) return false;
    const peer = conv.participantProfiles?.[peerId];
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      peer?.displayName?.toLowerCase().includes(q) ||
      peer?.username?.toLowerCase().includes(q) ||
      conv.lastMessageText.toLowerCase().includes(q)
    );
  });

  const availablePeers = allUsers.filter(
    (u) => u.uid !== currentUser.uid && !blockedSet.has(u.uid)
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !messageText.trim() || sending) return;
    setSending(true);
    const text = messageText;
    setMessageText('');
    try {
      await sendDirectMessage(activeConversation, currentUser, text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white border border-[#EAE7EF] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px]">
      {/* Conversation List */}
      <div
        className={`md:col-span-5 border-b md:border-b-0 md:border-r border-[#EAE7EF] flex flex-col ${
          activeConversation ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-[#EAE7EF] flex items-center justify-between gap-2">
          <h1 className="font-display text-lg font-bold text-[#17151D]">Messages</h1>
          <button
            type="button"
            onClick={() => setShowNewChat(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7251C7] text-white text-xs font-medium hover:bg-[#5F41AF]"
          >
            <MessageSquarePlus size={14} />
            New
          </button>
        </div>

        <div className="p-3 border-b border-[#EAE7EF]">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777381]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[#EAE7EF] bg-[#F8F7FB] text-xs focus:bg-white focus:outline-none focus:border-[#7251C7]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#EAE7EF]">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-display text-sm font-semibold text-[#17151D] mb-1">
                No conversations yet.
              </p>
              <p className="text-xs text-[#777381] leading-relaxed mb-4">
                Start connecting with people on ORBIT to begin a private conversation.
              </p>
              {availablePeers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowNewChat(true)}
                  className="px-4 py-2 rounded-xl bg-[#EEE8FC] text-[#7251C7] text-xs font-medium hover:bg-[#E3D9FB]"
                >
                  Start a conversation
                </button>
              )}
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const peerId = conv.participantIds.find((id) => id !== currentUser.uid) || '';
              const peer = conv.participantProfiles?.[peerId];
              const unread = conv.unreadCounts?.[currentUser.uid] || 0;
              const isSelected = conv.id === selectedConvId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedConvId(conv.id)}
                  className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors ${
                    isSelected ? 'bg-[#EEE8FC]/60' : 'hover:bg-[#F8F7FB]'
                  }`}
                >
                  <OrbitAvatar src={peer?.avatarUrl} name={peer?.displayName} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#17151D] truncate">
                        {peer?.displayName || 'ORBIT Member'}
                      </span>
                      <span className="text-[11px] text-[#777381] tabular-nums shrink-0">
                        {formatRelativeTime(conv.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p
                        className={`text-xs truncate ${
                          unread > 0 ? 'font-semibold text-[#17151D]' : 'text-[#777381]'
                        }`}
                      >
                        {conv.lastMessageText || 'Conversation started'}
                      </p>
                      {unread > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#7251C7] text-white text-[10px] font-semibold tabular-nums shrink-0">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Message Thread */}
      <div
        className={`md:col-span-7 flex flex-col ${
          activeConversation ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-base font-semibold text-[#17151D] mb-1">
              {conversations.length === 0 ? 'No conversations yet.' : 'Select a conversation'}
            </p>
            <p className="text-xs text-[#777381] max-w-xs">
              {conversations.length === 0
                ? 'Start a conversation with someone you follow.'
                : 'Choose a thread on the left to read and send messages.'}
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-3.5 border-b border-[#EAE7EF] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedConvId(null)}
                  className="md:hidden text-xs font-medium text-[#7251C7]"
                >
                  Back
                </button>
                <OrbitAvatar
                  src={otherSummary?.avatarUrl}
                  name={otherSummary?.displayName}
                  size="sm"
                  onClick={() => otherUid && onOpenProfile(otherUid)}
                />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => otherUid && onOpenProfile(otherUid)}
                    className="text-sm font-semibold text-[#17151D] hover:text-[#7251C7] truncate block"
                  >
                    {otherSummary?.displayName || 'ORBIT Member'}
                  </button>
                  <p className="text-[11px] text-[#777381] truncate">@{otherSummary?.username}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      id: activeConversation.id,
                      label: `conversation with @${otherSummary?.username || 'user'}`,
                    })
                  }
                  title="Report conversation"
                  aria-label="Report conversation"
                  className="p-2 rounded-lg text-[#777381] hover:text-[#17151D] hover:bg-[#F8F7FB]"
                >
                  <Flag size={16} />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!otherUid) return;
                    await toggleBlockUser(currentUser.uid, otherUid, false);
                    setSelectedConvId(null);
                    await onRefreshSafety();
                  }}
                  title="Block user"
                  aria-label="Block user"
                  className="p-2 rounded-lg text-[#777381] hover:text-red-600 hover:bg-red-50"
                >
                  <Ban size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F8F7FB]/50 max-h-[430px]">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-[#777381] py-8">
                  Send a message to start your conversation with {otherSummary?.displayName}.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUser.uid;
                  const isReadByPeer = otherUid ? msg.readBy.includes(otherUid) : false;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="group flex items-end gap-1.5 max-w-[80%]">
                        {isMine && !msg.deleted && (
                          <button
                            type="button"
                            onClick={() => void softDeleteMessage(activeConversation.id, msg.id)}
                            aria-label="Delete message"
                            className="opacity-0 group-hover:opacity-100 p-1 text-[#777381] hover:text-red-600 transition-opacity"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        <div
                          className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                            msg.deleted
                              ? 'bg-[#F8F7FB] border border-[#EAE7EF] text-[#777381] italic text-xs'
                              : isMine
                                ? 'bg-[#7251C7] text-white'
                                : 'bg-white border border-[#EAE7EF] text-[#17151D]'
                          }`}
                        >
                          {msg.text}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-[#777381] tabular-nums px-1">
                        <span>{formatRelativeTime(msg.createdAt)}</span>
                        {isMine && !msg.deleted && (
                          isReadByPeer ? (
                            <CheckCheck size={12} className="text-[#7251C7]" />
                          ) : (
                            <Check size={12} />
                          )
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="p-3.5 border-t border-[#EAE7EF] bg-white flex items-center gap-2"
            >
              <input
                type="text"
                maxLength={2000}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 px-3.5 py-2 rounded-xl border border-[#EAE7EF] bg-[#F8F7FB] text-sm focus:bg-white focus:outline-none focus:border-[#7251C7]"
              />
              <button
                type="submit"
                disabled={sending || !messageText.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-[#7251C7] text-white hover:bg-[#5F41AF] disabled:opacity-50 transition-colors"
              >
                <Send size={16} />
              </button>
            </form>
          </>
        )}
      </div>

      {/* New Conversation Modal */}
      {showNewChat && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white border border-[#EAE7EF] rounded-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE7EF]">
              <h3 className="font-display text-base font-semibold text-[#17151D]">
                Start a conversation
              </h3>
              <button
                type="button"
                onClick={() => setShowNewChat(false)}
                className="p-1.5 rounded-lg text-[#777381] hover:text-[#17151D]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#EAE7EF]">
              {availablePeers.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#777381]">
                  No other registered users available to message yet.
                </div>
              ) : (
                availablePeers.map((peer) => (
                  <button
                    key={peer.uid}
                    type="button"
                    onClick={async () => {
                      const conv = await getOrCreateConversation(currentUser, peer);
                      setShowNewChat(false);
                      setSelectedConvId(conv.id);
                    }}
                    className="w-full px-5 py-3 flex items-center gap-3 hover:bg-[#F8F7FB] text-left"
                  >
                    <OrbitAvatar src={peer.avatarUrl} name={peer.displayName} size="sm" />
                    <div>
                      <p className="text-sm font-medium text-[#17151D]">{peer.displayName}</p>
                      <p className="text-xs text-[#777381]">@{peer.username}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <ReportModal
          reporterId={currentUser.uid}
          targetType="message"
          targetId={reportTarget.id}
          targetLabel={reportTarget.label}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
};
