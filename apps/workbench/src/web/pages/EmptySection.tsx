import type { ReactNode } from 'react';

export interface EmptySectionProps {
  title: string;
  description: string;
  slice: string;
  nextStep: ReactNode;
}

export function EmptySection({ title, description, slice, nextStep }: EmptySectionProps) {
  return (
    <section className="empty-section" aria-labelledby="empty-section-title">
      <span className="empty-section__eyebrow">
        Shell S1 <span aria-hidden="true">·</span> {slice}
      </span>
      <h1 className="empty-section__title" id="empty-section-title">
        {title}
      </h1>
      <p className="empty-section__description">{description}</p>
      <p className="empty-section__next">{nextStep}</p>
    </section>
  );
}
