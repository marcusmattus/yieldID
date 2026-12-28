'use client';

/**
 * CardSwap: a perspective stack of cards that cycles front-to-back with GSAP.
 *
 * Adapted from the CardSwapShowcase component for YieldID: plain CSS classes
 * instead of Tailwind, and these fixes over the original:
 * - every timeline is killed on unmount and before a re-layout (no stray tweens);
 * - a re-layout places cards by their current order, not their original index;
 * - pausing never stacks a second interval; hover, keyboard focus, a hidden tab
 *   and the `paused` prop all pause the cycle, and a swap already moving always
 *   finishes (the original froze the dropped card mid-air on hover);
 * - with reduced motion the swap is a short fade-free slide and does not auto-play;
 * - cards behind the front one are hidden from screen readers.
 */
import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  type CSSProperties,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import gsap from 'gsap';

export interface CardSwapHandle {
  /** Send the front card to the back now. */
  next: () => void;
}

export interface CardSwapProps {
  width: number;
  height: number;
  /** Horizontal step between stacked cards, px. */
  cardDistance?: number;
  /** Vertical step between stacked cards, px. */
  verticalDistance?: number;
  /** Time between swaps, ms. */
  delay?: number;
  /** Stop the automatic cycle (manual `next()` still works). */
  paused?: boolean;
  pauseOnHover?: boolean;
  skewAmount?: number;
  easing?: 'linear' | 'elastic';
  onCardClick?: (idx: number) => void;
  /** Called with the index of the card now in front. */
  onFrontChange?: (idx: number) => void;
  className?: string;
  children: ReactNode;
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  customClass?: string;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card({ customClass, className, ...rest }, ref) {
  return <div ref={ref} {...rest} className={['yf-swapcard', customClass, className].filter(Boolean).join(' ')} />;
});

interface Slot {
  x: number;
  y: number;
  z: number;
  zIndex: number;
}

const makeSlot = (i: number, dx: number, dy: number, total: number): Slot => ({
  x: i * dx,
  y: -i * dy,
  z: -i * dx * 1.5,
  zIndex: total - i,
});

const placeNow = (el: HTMLElement, slot: Slot, skew: number) =>
  gsap.set(el, {
    x: slot.x,
    y: slot.y,
    z: slot.z,
    xPercent: -50,
    yPercent: -50,
    skewY: skew,
    transformOrigin: 'center center',
    zIndex: slot.zIndex,
    force3D: true,
  });

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CardSwap = forwardRef<CardSwapHandle, CardSwapProps>(function CardSwap(
  {
    width,
    height,
    cardDistance = 60,
    verticalDistance = 70,
    delay = 5000,
    paused = false,
    pauseOnHover = false,
    skewAmount = 6,
    easing = 'elastic',
    onCardClick,
    onFrontChange,
    className,
    children,
  },
  handle,
) {
  const childArr = useMemo(() => Children.toArray(children).filter(isValidElement) as ReactElement<CardProps>[], [children]);
  const total = childArr.length;
  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const order = useRef<number[]>([]);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const hovering = useRef(false);
  const swapRef = useRef<() => void>(() => {});
  const frontCb = useRef(onFrontChange);
  frontCb.current = onFrontChange;

  if (order.current.length !== total) order.current = Array.from({ length: total }, (_, i) => i);

  const syncAria = useCallback(() => {
    order.current.forEach((idx, pos) => {
      const el = cardEls.current[idx];
      if (!el) return;
      if (pos === 0) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    });
  }, []);

  // Layout and swap logic. Re-runs when geometry or easing changes.
  useEffect(() => {
    const reduced = prefersReducedMotion();
    const cfg =
      easing === 'elastic' && !reduced
        ? { ease: 'elastic.out(0.6,0.9)', durDrop: 2, durMove: 2, durReturn: 2, promoteOverlap: 0.9, returnDelay: 0.05 }
        : { ease: 'power1.inOut', durDrop: reduced ? 0.35 : 0.8, durMove: reduced ? 0.35 : 0.8, durReturn: reduced ? 0.35 : 0.8, promoteOverlap: 0.45, returnDelay: 0.2 };

    tl.current?.kill();
    tl.current = null;
    order.current.forEach((idx, pos) => {
      const el = cardEls.current[idx];
      if (el) placeNow(el, makeSlot(pos, cardDistance, verticalDistance, total), skewAmount);
    });
    syncAria();

    swapRef.current = () => {
      if (order.current.length < 2 || tl.current?.isActive()) return;
      const [front, ...rest] = order.current;
      const elFront = cardEls.current[front];
      if (!elFront) return;

      const t = gsap.timeline();
      tl.current = t;
      t.to(elFront, { y: `+=${Math.round(height * 1.15)}`, duration: cfg.durDrop, ease: cfg.ease });
      t.addLabel('promote', `-=${cfg.durDrop * cfg.promoteOverlap}`);
      rest.forEach((idx, i) => {
        const el = cardEls.current[idx];
        if (!el) return;
        const slot = makeSlot(i, cardDistance, verticalDistance, total);
        t.set(el, { zIndex: slot.zIndex }, 'promote');
        t.to(el, { x: slot.x, y: slot.y, z: slot.z, duration: cfg.durMove, ease: cfg.ease }, `promote+=${i * 0.15}`);
      });
      // The new front card is known as soon as the others start to move.
      t.call(
        () => {
          order.current = [...rest, front];
          syncAria();
          frontCb.current?.(rest[0]);
        },
        undefined,
        'promote',
      );
      const back = makeSlot(total - 1, cardDistance, verticalDistance, total);
      t.addLabel('return', `promote+=${cfg.durMove * cfg.returnDelay}`);
      t.call(() => void gsap.set(elFront, { zIndex: back.zIndex }), undefined, 'return');
      t.to(elFront, { x: back.x, y: back.y, z: back.z, duration: cfg.durReturn, ease: cfg.ease }, 'return');
    };

    return () => {
      tl.current?.kill();
      tl.current = null;
    };
  }, [cardDistance, verticalDistance, skewAmount, easing, height, total, syncAria]);

  // Auto-cycle. One interval at most; paused by prop, hover, focus or a hidden tab.
  useEffect(() => {
    const node = container.current;
    if (!node || total < 2) return;
    const autoplay = !paused && !prefersReducedMotion();
    let timer: number | undefined;

    const canRun = () => autoplay && !hovering.current && !node.contains(document.activeElement) && document.visibilityState === 'visible';
    const stop = () => {
      window.clearInterval(timer);
      timer = undefined;
    };
    const start = () => {
      stop();
      if (canRun()) timer = window.setInterval(() => swapRef.current(), delay);
    };
    const onEnter = () => {
      if (!pauseOnHover) return;
      hovering.current = true;
      stop(); // let a swap already moving finish, so no card is left hanging mid-drop
    };
    const onLeave = () => {
      if (!pauseOnHover) return;
      hovering.current = false;
      start();
    };

    node.addEventListener('mouseenter', onEnter);
    node.addEventListener('mouseleave', onLeave);
    node.addEventListener('focusin', stop);
    node.addEventListener('focusout', start);
    document.addEventListener('visibilitychange', start);
    start();
    return () => {
      stop();
      node.removeEventListener('mouseenter', onEnter);
      node.removeEventListener('mouseleave', onLeave);
      node.removeEventListener('focusin', stop);
      node.removeEventListener('focusout', start);
      document.removeEventListener('visibilitychange', start);
    };
  }, [paused, pauseOnHover, delay, total]);

  useImperativeHandle(handle, () => ({ next: () => {
    tl.current?.progress(1);
    swapRef.current();
  } }), []);

  const stackW = width + cardDistance * (total - 1);
  const stackH = height + verticalDistance * (total - 1);
  const anchor: CSSProperties = { left: width / 2, top: verticalDistance * (total - 1) + height / 2 };

  return (
    <div ref={container} className={['yf-swap', className].filter(Boolean).join(' ')} style={{ width: stackW, height: stackH }}>
      {childArr.map((child, i) =>
        cloneElement(child, {
          key: child.key ?? i,
          ref: (el: HTMLDivElement | null) => {
            cardEls.current[i] = el;
          },
          style: { width, height, ...anchor, ...(child.props.style ?? {}) },
          onClick: (e: React.MouseEvent<HTMLDivElement>) => {
            child.props.onClick?.(e);
            onCardClick?.(i);
          },
        } as CardProps & { ref: (el: HTMLDivElement | null) => void }),
      )}
    </div>
  );
});

export default CardSwap;
