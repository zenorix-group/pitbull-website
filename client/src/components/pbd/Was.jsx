import React from 'react';
import { money } from '@/page/user/components/checkout-reference';

// The admin's strike-through ("was") price, shown beside the selling price when it is higher.
export default function Was({ price, markup, currency = 'EUR' }) {
  const was = Number(markup);
  if (!Number.isFinite(was) || !Number.isFinite(Number(price)) || was <= Number(price)) return null;
  return <s className="was" aria-label={`Was ${money(was, currency)}`}>{money(was, currency)}</s>;
}
