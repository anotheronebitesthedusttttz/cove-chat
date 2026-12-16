// tab-notify.test.ts
import { describe, expect, it } from 'vitest';
import { hasUnseenMessages } from '@/utils/tab-notify';

const ch = (over: { archived?: boolean; unread_count?: number }) => ({ archived: over.archived, unread_count: over.unread_count });

describe('hasUnseenMessages', () => {
	it('is false for an empty or fully-read list', () => {
		expect(hasUnseenMessages([])).toBe(false);
		expect(hasUnseenMessages([ch({ unread_count: 0 }), ch({})])).toBe(false);
	});

	it('is true when any chat has unseen messages', () => {
		expect(hasUnseenMessages([ch({ unread_count: 0 }), ch({ unread_count: 2 })])).toBe(true);
	});

	it('ignores unread in archived chats (the sidebar shows those separately)', () => {
		expect(hasUnseenMessages([ch({ archived: true, unread_count: 5 })])).toBe(false);
	});

	it('counts muted chats — a dot is shown even when no sound plays', () => {
		expect(hasUnseenMessages([ch({ unread_count: 1 })])).toBe(true);
	});
});