import { images } from '/components/gallery.js'
import { prefetchImage, canPrefetchImages, galleryImageSource } from '/scripts/utils.js'

export function prefetch() {
  if (!canPrefetchImages()) return
  images.slice(0, 4).forEach(({ thumbnail }) => prefetchImage(thumbnail))
}

export function render() {
  return /* html */`
    <section class="intro-alt">
      <h2>Gallery</h2>
      <p>A collection of mathematical art.</p>
    </section>

    <div class="gallery" id="gallery-grid"></div>
  `
}

export function init() {
  const gallery = document.getElementById('gallery-grid')
  if (!gallery) return

  // Assign URLs only near the viewport: some browsers request every dynamic
  // thumbnail before the grid's initial layout has settled.
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue
      target.src = target.dataset.src
      delete target.dataset.src
      observer.unobserve(target)
    }
  }, { rootMargin: '800px' })
  const hoverTimers = new Set()
  window._pageCleanup = () => {
    observer?.disconnect()
    hoverTimers.forEach(clearTimeout)
  }

  images.forEach(({ thumbnail, thumbnailWidth, thumbnailHeight, alt, title }, index) => {
    const wrapper = document.createElement('div')
    wrapper.className = 'gallery-item'

    const titleEl = document.createElement('p')
    titleEl.className = 'thumbnail-title'
    titleEl.innerHTML = title

    const img = document.createElement('img')
    img.alt = alt
    img.loading = 'lazy'
    img.decoding = 'async'
    img.width = thumbnailWidth
    img.height = thumbnailHeight
    img.style.height = 'auto'
    img.style.aspectRatio = `${thumbnailWidth} / ${thumbnailHeight}`
    if (observer) img.dataset.src = thumbnail
    else img.src = thumbnail
    img.onerror = () => { img.style.display = 'none'; wrapper.classList.add('img-error') }

    const btn = document.createElement('button')
    btn.className = 'img-btn'
    btn.style.width = '100%'
    btn.setAttribute('aria-label', `Open ${title}`)
    let preloaded = false
    btn.addEventListener('mouseenter', () => {
      if (preloaded || !canPrefetchImages()) return
      const t = setTimeout(() => {
        hoverTimers.delete(t)
        preloaded = true
        const p = new Image()
        p.fetchPriority = 'low'
        p.src = galleryImageSource(images[index])
      }, 150)
      hoverTimers.add(t)
      btn.addEventListener('mouseleave', () => { clearTimeout(t); hoverTimers.delete(t) }, { once: true })
    })
    btn.addEventListener('click', () => window._openGallery?.(images, index))
    btn.appendChild(img)

    wrapper.appendChild(titleEl)
    wrapper.appendChild(btn)
    gallery.appendChild(wrapper)
    observer?.observe(img)
  })

  // If a specific item was requested (e.g. from the home page museum modal link),
  // open the gallery carousel at that index after the grid is built.
  if (window._pendingGalleryOpen !== undefined) {
    const idx = window._pendingGalleryOpen
    window._pendingGalleryOpen = undefined
    // Defer one frame so the gallery grid is fully in the DOM
    requestAnimationFrame(() => window._openGallery?.(images, idx))
  }
}
