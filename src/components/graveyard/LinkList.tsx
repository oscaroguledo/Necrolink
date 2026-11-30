'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { STATUS, type ResultStatus } from '../status';
import { LinkCard } from '../LinkCard';
import type { ClientLink, ClientResult } from '@/lib/client/api';

interface Props {
  status: ResultStatus;
  items: Array<{ link: ClientLink; result: ClientResult }>;
  selected: ReadonlySet<string>;
  onToggle: (linkId: string) => void;
  defaultOpen?: boolean;
}

export function LinkList({ status, items, selected, onToggle, defaultOpen = true }: Props) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const style = STATUS[status];
  
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={`section-${status}-heading`} className="scroll-mt-6">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-controls={`section-${status}-content`}
        className="group w-full text-left"
      >
        <h2 id={`section-${status}-heading`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span aria-hidden="true" className={`text-2xl sm:text-3xl ${status === 'living' ? 'flicker' : ''}`}>
            {style.emoji}
          </span>
          <span className={`font-spooky text-3xl tracking-wide sm:text-4xl ${style.text}`}>
            {style.plural}
          </span>
          <span className="font-display text-lg text-mist-muted tabular-nums">
            ({items.length})
          </span>
          <span className="ml-auto text-sm text-mist-faint transition-colors group-hover:text-mist">
            {isOpen ? '▼' : '▶'}
          </span>
        </h2>
        <p className="mt-1 max-w-2xl text-pretty text-sm text-mist-muted">
          {style.blurb}
        </p>
      </button>
      
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={`section-${status}-content`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <ul className="mt-5 grid gap-5 [perspective:1200px] md:grid-cols-2 xl:grid-cols-3">
              {items.map(({ link, result }) => (
                <LinkCard
                  key={link.id}
                  link={link}
                  result={result}
                  selected={selected.has(link.id)}
                  onToggle={() => onToggle(link.id)}
                />
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
