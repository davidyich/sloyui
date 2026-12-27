import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { CascadingMenu } from '../src/components/cascading-menu';

it('converts anchor and context coordinates to the portal scale at 200% CSS zoom', () => {
  const previous = Object.getOwnPropertyDescriptor(Element.prototype, 'currentCSSZoom');
  Object.defineProperty(Element.prototype, 'currentCSSZoom', { configurable: true, value: 2 });
  try {
    const anchorRef = createRef<HTMLButtonElement>();
    render(<button ref={anchorRef}>Trigger</button>);
    anchorRef.current!.getBoundingClientRect = () => new DOMRect(24, 64, 56, 56);
    const props = { anchorRef, open: true, onOpenChange: () => {}, label: 'Actions', items: [{ id: 'one', label: 'One' }] };
    const view = render(<CascadingMenu {...props} placement="right-start" anchorGap={4} />);
    const menu = screen.getByRole('menu', { name: 'Actions' });
    expect(menu.style.left).toBe('44px');
    expect(menu.style.top).toBe('32px');
    expect(menu.style.maxHeight).toBe(`${window.innerHeight / 2 - 16}px`);
    view.rerender(<CascadingMenu {...props} point={{ x: 200, y: 160 }} />);
    expect(menu.style.left).toBe('100px');
    expect(menu.style.top).toBe('80px');
  } finally {
    if (previous) Object.defineProperty(Element.prototype, 'currentCSSZoom', previous);
    else Reflect.deleteProperty(Element.prototype, 'currentCSSZoom');
  }
});
