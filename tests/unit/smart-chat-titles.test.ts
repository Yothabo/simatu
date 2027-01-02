import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createAssistantConversationTitle } from '../../src/systems/homepage/discover/dock/composer/useSmartChatConversations';
import type { AssistantMessage } from '../../src/systems/homepage/discover/dock/panels/smart-chat/smart-chat.types';

const message = (text: string, id = 'message-1'): AssistantMessage => ({
  id,
  text,
  attachments: [],
  createdAt: 1,
});

describe('Smart Chat conversation titles', () => {
  it('derives a concise title from the opening request when the conversation is finished', () => {
    expect(createAssistantConversationTitle([
      message('I need a plumber to fix a leaking kitchen tap.'),
      message('The appointment should be this weekend.', 'message-2'),
    ])).toBe('I need a plumber to fix a leaking kitchen tap');
  });

  it('uses a photo-request title when the conversation contains only attachments', () => {
    expect(createAssistantConversationTitle([message('')])).toBe('Photo request');
  });

  it('keeps generated titles concise without cutting a word in half', () => {
    const title = createAssistantConversationTitle([
      message('I need someone to repair and repaint the entire outside wall of my house next week'),
    ]);
    expect(title.length).toBeLessThanOrEqual(56);
    expect(title.endsWith('…')).toBe(true);
  });

  it('starts every new thread with the neutral Smart Chat title and only renames it on return to the list', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/systems/homepage/discover/dock/composer/useSmartChatConversations.ts'),
      'utf8',
    );
    expect(source).toContain("title: 'Smart Chat'");
    const completion = source.slice(
      source.indexOf('const returnToAssistantList'),
      source.indexOf('const finishAssistantReturn'),
    );
    expect(completion).toContain('createAssistantConversationTitle(conversation.messages)');
    expect(source).not.toContain('title: createAssistantConversationTitle(message)');
  });
});
