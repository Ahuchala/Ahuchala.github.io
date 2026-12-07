/* ============================
   SHARED UTILITY FUNCTIONS
============================ */

/**
 * Injects a <link rel="prefetch"> tag for an image URL, deduplicating so
 * that the same URL is never inserted twice.
 *
 * @param {string} href - Absolute or root-relative URL of the image.
 */
export function prefetchImage(href) {
  if (document.querySelector(`link[rel="prefetch"][href="${href}"]`)) return
  const link = document.createElement('link')
  link.rel = 'prefetch'
  link.as = 'image'
  link.href = href
  document.head.appendChild(link)
}

// Avoid speculative artwork downloads on touch devices and constrained links.
export function canPrefetchImages() {
  const connection = navigator.connection
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !connection?.saveData &&
    !['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
}

export function galleryImageSource(item) {
  return window.matchMedia('(max-width: 768px)').matches
    ? (item.mobile || item.full)
    : item.full
}
