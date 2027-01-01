import type { ProviderChatConversation } from './provider-chat.types';

export const INITIAL_CONVERSATIONS: ProviderChatConversation[] = [
  {
    id: 'cleaning',
    provider: 'Lerato Cleaning Services',
    preview: 'Perfect, see you then.',
    previewTime: '10:42',
    unread: 2,
    messages: [
      { id: 'cleaning-1', sender: 'client', body: 'Hi, I wanted to confirm the arrival time for our appointment.', time: '10:30', delivery: 'read' },
      { id: 'cleaning-2', sender: 'provider', body: 'Hello! I can arrive at 09:00. Does that work for you?', time: '10:35', delivery: 'delivered' },
      { id: 'cleaning-3', sender: 'client', body: 'That works, thank you.', time: '10:39', delivery: 'read' },
      { id: 'cleaning-4', sender: 'provider', body: 'Perfect, see you then.', time: '10:42', delivery: 'delivered' },
    ],
  },
  {
    id: 'braiding',
    provider: 'The Hair Lounge',
    preview: 'Please bring your preferred style reference.',
    previewTime: 'Yesterday',
    unread: 0,
    messages: [
      { id: 'braiding-1', sender: 'provider', body: 'Your appointment is confirmed. Please bring your preferred style reference.', time: '16:15', delivery: 'delivered' },
      { id: 'braiding-2', sender: 'client', body: 'Thank you. I will have it ready.', time: '16:22', delivery: 'read' },
    ],
  },
  {
    id: 'plumbing',
    provider: 'Mokoena Plumbing',
    preview: 'I have the address details. Thank you.',
    previewTime: 'Mon',
    unread: 0,
    messages: [
      { id: 'plumbing-1', sender: 'client', body: 'I have shared the access instructions for the property.', time: '08:50', delivery: 'read' },
      { id: 'plumbing-2', sender: 'provider', body: 'I have the address details. Thank you.', time: '09:02', delivery: 'delivered' },
    ],
  },
  {
    id: 'makeup',
    provider: 'Nandi Beauty Studio',
    preview: 'Could you share the appointment address?',
    previewTime: '11:18',
    unread: 0,
    messages: [
      { id: 'makeup-1', sender: 'provider', body: 'Your preferred time is available.', time: '11:10', delivery: 'delivered' },
      { id: 'makeup-2', sender: 'client', body: 'Could you share the appointment address?', time: '11:18', delivery: 'sent' },
    ],
  },
  {
    id: 'photography',
    provider: 'Tumi Visuals',
    preview: 'I will send the reference photos shortly.',
    previewTime: '09:26',
    unread: 0,
    messages: [
      { id: 'photography-1', sender: 'provider', body: 'Please send through your reference photos when ready.', time: '09:20', delivery: 'read' },
      { id: 'photography-2', sender: 'client', body: 'I will send the reference photos shortly.', time: '09:26', delivery: 'delivered' },
    ],
  },
  {
    id: 'garden',
    provider: 'Green Space Care',
    preview: 'Thank you, the garden looks great.',
    previewTime: 'Yesterday',
    unread: 0,
    messages: [
      { id: 'garden-1', sender: 'provider', body: 'The garden maintenance is complete.', time: '15:40', delivery: 'read' },
      { id: 'garden-2', sender: 'client', body: 'Thank you, the garden looks great.', time: '15:48', delivery: 'read' },
    ],
  },
];
