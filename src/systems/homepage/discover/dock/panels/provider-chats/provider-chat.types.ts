export type ChatMessageAttachment = { name: string; type: string; url: string };
export type ChatSendPayload = { text?: string; attachments?: File[] };

export type ProviderChatMessage = {
  id: string;
  sender: 'client' | 'provider';
  body: string;
  time: string;
  delivery: 'sent' | 'delivered' | 'read';
  attachments?: ChatMessageAttachment[];
  createdAt?: number;
  edited?: boolean;
  deleted?: boolean;
};

export type ProviderChatConversation = {
  id: string;
  provider: string;
  avatar?: string;
  preview: string;
  previewTime: string;
  unread: number;
  messages: ProviderChatMessage[];
};
