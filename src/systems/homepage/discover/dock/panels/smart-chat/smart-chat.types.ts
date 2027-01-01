export type AssistantMessage = {
  id: string;
  text: string;
  attachments: Array<{ name: string; url: string }>;
  createdAt: number;
};

export type AssistantConversation = {
  id: string;
  title: string;
  preview: string;
  updatedAt: number;
  messages: AssistantMessage[];
};
