import { expect, it } from 'vitest';
import { richTextSafeLink } from '../src/components/rich-text-links';
it.each(['https://example.com/docs', 'http://example.com', 'mailto:person@example.com', 'tel:+123456', '/docs', '#note', '?page=2', 'foo.md', './foo.md', '../docs/foo.md'])('accepts supported link %s', value => expect(richTextSafeLink(value)).toBe(value));
it.each([null, {}, 42, '', 'javascript:alert(1)', 'data:text/html,test', 'https:foo', 'https://', '//evil.test', '/\\evil.test', 'https://good.test\\@evil.test', '\nhttps://example.com', 'https://exa\tmple.com'])('rejects malformed or unsafe link %s', value => expect(richTextSafeLink(value)).toBeUndefined());
