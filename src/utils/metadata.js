'use client';

import { useEffect } from 'react';
import { APP_NAME, ROUTE_METADATA } from './routeMetadata';

export { APP_NAME, ROUTE_METADATA };

function upsertMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Dynamically updates document title and meta description/OpenGraph tags on client state changes.
 */
export function useDocumentMetadata({ title, description } = {}) {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (title) {
      document.title = title.includes(APP_NAME) ? title : `${title} | ${APP_NAME}`;
      upsertMetaTag('property', 'og:title', document.title);
    }
    if (description) {
      upsertMetaTag('name', 'description', description);
      upsertMetaTag('property', 'og:description', description);
    }
  }, [title, description]);
}
