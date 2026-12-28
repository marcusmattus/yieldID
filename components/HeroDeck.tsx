'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Card, CardSwap, type CardSwapHandle } from '@/components/CardSwap';

/** The four screens the hero deck cycles through. All figures are illustrative. */
const SCREENS = [
  { key: 'earn', label: 'Earn', tone: 'ember' },
  { key: 'id', label: 'YieldID', tone: 'teal' },
  { key: 'signal', label: 'Signal', tone: 'amber' },
  { key: 'add', label: 'Add crypto', tone: 'info' },
] as const;

const COUNT = SCREENS.length;
const MAX_W = 460;

function Sample() {
  return (
    <span className="yf-badge yf-badge--sample">
      <span className="yf-badge__dot" aria-hidden="true" />
      Sample data
    </span>
  );
}

function ScreenHead({ idx, icon }: { idx: number; icon: keyof typeof Icon }) {
  const s = SCREENS[idx];
  return (
    <div className="yf-swapcard__head">
      <span className={`yf-swapcard__tag yf-swapcard__tag--${s.tone}`}>
        {Icon[icon](16)}
        {s.label}
      </span>
      <Sample />
    </div>
  );
}

function EarnScreen() {
  return (
    <>
      <ScreenHead idx={0} icon="home" />
      <div>
        <p className="yf-swapcard__eyebrow">Capital across sleeves</p>
        <p className="yf-swapcard__big">
          100,000<small>.00 USDC</small>
        </p>
      </div>
      <ul className="yf-swapcard__rows">
        <li className="is-hot">
          <span>
            <b>Venue B</b>
            <small>Best net · meets rule</small>
          </span>
          <span className="num">
            6.39%<small>net</small>
          </span>
          <span className="num yf-swapcard__edge">+139 bp</span>
        </li>
        <li>
          <span>
            <b>Venue A</b>
            <small>Highest gross 9.00%</small>
          </span>
          <span className="num">
            5.35%<small>net</small>
          </span>
          <span className="num">+35 bp</span>
        </li>
      </ul>
    </>
  );
}

function IdScreen() {
  const wallets = [
    ['Solana', 'primary', '[address]'],
    ['Solana', 'linked', '[address]'],
    ['Base · EVM', 'linked', '[address]'],
  ];
  return (
    <>
      <ScreenHead idx={1} icon="id" />
      <p className="yf-swapcard__handle">
        <span className="yf-chip__mark" aria-hidden="true" />
        [handle]@[domain]
      </p>
      <ul className="yf-swapcard__wallets">
        {wallets.map(([chain, role, addr]) => (
          <li key={chain + role}>
            <span className="yf-swapcard__ok">{Icon.check(14)}</span>
            <span>
              <b>{chain}</b>
              <small>{role}</small>
            </span>
            <code>{addr}</code>
          </li>
        ))}
      </ul>
      <p className="yf-swapcard__foot">Each wallet signed. Anyone can check the record in DNS.</p>
    </>
  );
}

function SignalScreen() {
  const checks = ['Edge beats your 50 bp rule', 'Move cost spread over 30 days', 'Venue on your allow list'];
  return (
    <>
      <ScreenHead idx={2} icon="signal" />
      <div>
        <p className="yf-swapcard__eyebrow">Proposed switch</p>
        <p className="yf-swapcard__route">
          Venue A {Icon.arrowRight(18)} <b>Venue B</b>
        </p>
      </div>
      <ul className="yf-swapcard__checks">
        {checks.map((c) => (
          <li key={c}>
            <span className="yf-swapcard__ok">{Icon.check(14)}</span>
            {c}
          </li>
        ))}
      </ul>
      <div className="yf-swapcard__actions" aria-hidden="true">
        <span className="yf-swapcard__btn yf-swapcard__btn--primary">Sign switch · +139 bp</span>
        <span className="yf-swapcard__btn">Ignore</span>
      </div>
    </>
  );
}

function AddScreen() {
  const ways: [keyof typeof Icon, string, string][] = [
    ['arrowDown', 'From an exchange', 'USDC on Solana'],
    ['route', 'Bridge', 'From Base or Ethereum'],
    ['card', 'Card or bank', 'Straight to your wallet'],
  ];
  return (
    <>
      <ScreenHead idx={3} icon="wallet" />
      <p className="yf-swapcard__eyebrow">Three ways in</p>
      <ul className="yf-swapcard__ways">
        {ways.map(([icon, title, sub]) => (
          <li key={title}>
            <span className="yf-swapcard__wayicon">{Icon[icon](18)}</span>
            <span>
              <b>{title}</b>
              <small>{sub}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="yf-swapcard__foot">You sign every transaction. We never hold a coin.</p>
    </>
  );
}

const SCREEN_BODIES = [EarnScreen, IdScreen, SignalScreen, AddScreen];

export function HeroDeck() {
  const wrap = useRef<HTMLDivElement>(null);
  const deck = useRef<CardSwapHandle>(null);
  const [avail, setAvail] = useState(560);
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);

  // Size the stack to the column it sits in.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setAvail(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const compact = avail < 480;
  const dx = compact ? 16 : 34;
  const dy = compact ? 20 : 36;
  const width = Math.max(260, Math.min(MAX_W, avail - dx * (COUNT - 1)));
  const height = Math.round(compact ? 410 : Math.max(380, Math.min(420, width * 0.88)));

  return (
    <div className="yf-herodeck" ref={wrap}>
      <div className="yf-herodeck__stage" role="region" aria-roledescription="carousel" aria-label="Sample YieldID screens">
        <CardSwap
          ref={deck}
          width={width}
          height={height}
          cardDistance={dx}
          verticalDistance={dy}
          delay={4500}
          skewAmount={compact ? 1.5 : 2.5}
          pauseOnHover
          paused={paused}
          onFrontChange={setFront}
        >
          {SCREEN_BODIES.map((Body, i) => (
            <Card key={SCREENS[i].key} aria-roledescription="slide" aria-label={`${i + 1} of ${COUNT}: ${SCREENS[i].label}`}>
              <Body />
            </Card>
          ))}
        </CardSwap>
      </div>

      <div className="yf-herodeck__bar">
        <ol className="yf-herodeck__dots" aria-label="Screens">
          {SCREENS.map((s, i) => (
            <li key={s.key} className={i === front ? 'is-on' : undefined} aria-current={i === front ? 'true' : undefined}>
              <span>{s.label}</span>
            </li>
          ))}
        </ol>
        <div className="yf-herodeck__ctl">
          <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? 'Play' : 'Pause'}
          </button>
          <button type="button" onClick={() => deck.current?.next()} aria-label="Next screen">
            Next {Icon.arrowRight(16)}
          </button>
        </div>
      </div>
    </div>
  );
}
