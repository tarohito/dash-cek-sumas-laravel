export interface DynamicDropdownLayout {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  direction: 'up' | 'down';
}

export function computeDynamicDropdownLayout(
  triggerEl: HTMLElement | null,
  panelEl: HTMLElement | null,
  options: {
    minWidth?: number;
    maxWidth?: number;
    estimatedHeight?: number;
    maxCapHeight?: number;
    edgeMargin?: number;
    gap?: number;
  } = {}
): DynamicDropdownLayout | null {
  if (!triggerEl) return null;

  const {
    minWidth = 260,
    maxWidth = Number.POSITIVE_INFINITY,
    estimatedHeight = 300,
    maxCapHeight = 360,
    edgeMargin = 10,
    gap = 6,
  } = options;

  const rect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceBelow = Math.max(0, vh - rect.bottom - gap - edgeMargin);
  const spaceAbove = Math.max(0, rect.top - gap - edgeMargin);

  const measuredHeight = panelEl ? Math.min(panelEl.scrollHeight, maxCapHeight) : estimatedHeight;
  const desiredHeight = Math.max(estimatedHeight, measuredHeight);

  let direction: 'up' | 'down' = 'down';
  if (spaceBelow >= desiredHeight) {
    direction = 'down';
  } else if (spaceAbove >= desiredHeight) {
    direction = 'up';
  } else {
    direction = spaceAbove > spaceBelow ? 'up' : 'down';
  }

  const availableVertical = direction === 'down' ? spaceBelow : spaceAbove;
  const maxHeight =
    availableVertical >= 120
      ? Math.min(maxCapHeight, availableVertical)
      : Math.max(96, availableVertical);

  const rawWidth = Math.min(Math.max(rect.width, minWidth), maxWidth);
  const width = Math.min(rawWidth, vw - edgeMargin * 2);
  const spaceRight = vw - rect.left - edgeMargin;
  const spaceLeft = rect.right - edgeMargin;

  let left = rect.left;
  if (spaceRight >= width) {
    left = rect.left;
  } else if (spaceLeft >= width) {
    left = rect.right - width;
  } else {
    left = Math.max(edgeMargin, vw - width - edgeMargin);
  }
  left = Math.max(edgeMargin, Math.min(left, vw - width - edgeMargin));

  const top = direction === 'down' ? rect.bottom + gap : rect.top - gap;

  return { top, left, width, maxHeight, direction };
}
