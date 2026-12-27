import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  List,
  ListOrdered,
  SquareCheck,
  Braces,
  Quote,
  MessageSquareText,
  Minus,
  Image,
  Table2,
  Columns2,
  FileText,
  ListTree,
  Timer,
  Paperclip,
  Sigma,
  Bell,
  MousePointer2,
  Link,
} from 'lucide-react';
import type { IconSource } from './primitives.js';
/** Quiet's families mapped to the kit's canonical semantic accents. */
export function richTextBlockIconAccent(type: string): string {
  if (['bullet', 'numbered', 'todo', 'grid', 'columns', 'column'].includes(type)) return 'purple';
  if (['code', 'table'].includes(type)) return 'green';
  if (['divider', 'callout', 'countdown'].includes(type)) return 'orange';
  if (type === 'image') return 'yellow';
  if (
    ['paragraph', 'quote', 'toggle', 'subpage-list', 'file', 'video', 'formula', 'reminder', 'button', 'link'].includes(
      type
    ) ||
    /^heading[1-6]$/.test(type)
  )
    return 'blue';
  return 'neutral';
}
/** One glyph contract shared by the block rail and block insertion/type menus. */
export function richTextBlockIcon(type: string, fallback?: IconSource): IconSource {
  switch (type) {
    case 'paragraph':
      return Type;
    case 'heading1':
      return Heading1;
    case 'heading2':
      return Heading2;
    case 'heading3':
      return Heading3;
    case 'heading4':
      return Heading4;
    case 'heading5':
      return Heading5;
    case 'heading6':
      return Heading6;
    case 'bullet':
      return List;
    case 'numbered':
      return ListOrdered;
    case 'todo':
      return SquareCheck;
    case 'code':
      return Braces;
    case 'quote':
      return Quote;
    case 'callout':
      return MessageSquareText;
    case 'divider':
      return Minus;
    case 'image':
      return Image;
    case 'table':
      return Table2;
    case 'grid':
    case 'columns':
    case 'column':
      return Columns2;
    case 'subpage-list':
      return ListTree;
    case 'countdown':
      return Timer;
    case 'file':
    case 'video':
      return Paperclip;
    case 'formula':
      return Sigma;
    case 'reminder':
      return Bell;
    case 'button':
      return MousePointer2;
    case 'link':
      return Link;
    default:
      return fallback ?? FileText;
  }
}
