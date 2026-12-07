import { canPrefetchImages, galleryImageSource } from '/scripts/utils.js'
import { setupModalScroll } from '/scripts/modalScroll.js'

function removeMathTabIndex(el) {
  el.querySelectorAll('mjx-container[tabindex]').forEach(m => m.removeAttribute('tabindex'))
}

const routes = {
  '/':          () => import('/pages/home.js'),
  '/gallery':   () => import('/pages/gallery.js'),
  '/hodge':     () => import('/pages/hodge.js'),
  '/research':  () => import('/pages/research.js'),
  '/teaching':  () => import('/pages/teaching.js'),
  '/oeis':      () => import('/pages/oeis.js'),
}

const navOrder = ['/', '/gallery', '/hodge', '/research', '/teaching', '/oeis']
let currentPath = null

function getTransitionType(from, to) {
  const fromIdx = navOrder.indexOf(from)
  const toIdx = navOrder.indexOf(to)
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return 0
  return toIdx > fromIdx ? 1 : -1
}

const pageTitles = {
  '/':          'Andy Huchala',
  '/gallery':   'Gallery | Andy Huchala',
  '/hodge':     'Hodge Diamond Calculator | Andy Huchala',
  '/research':  'Research | Andy Huchala',
  '/teaching':  'Teaching | Andy Huchala',
  '/oeis':      'OEIS | Andy Huchala',
}

function normalizePath(path) {
  if (path === '/index.html' || path === '') return '/'
  // Strip trailing slash unless it's just /
  return path.length > 1 ? path.replace(/\/$/, '') : path
}

function updateActiveNav(path) {
  document.querySelectorAll('.navbar-items a').forEach(a => {
    const linkPath = normalizePath(new URL(a.href, window.location.origin).pathname)
    const isActive = linkPath === path
    a.classList.toggle('active', isActive)
    a.setAttribute('aria-current', isActive ? 'page' : 'false')
  })
}

function setupModal() {
  window._modalCleanup?.()

  const modal = document.getElementById('image-modal')
  if (!modal) return

  const modalImage = document.getElementById('modal-image')
  const modalTitle = document.getElementById('modal-title')
  const modalDescription = document.getElementById('modal-description')
  if (!modalImage || !modalTitle || !modalDescription) return
  const modalScroll = setupModalScroll(modal)

  const prevBtn = modal.querySelector('.modal-prev')
  const nextBtn = modal.querySelector('.modal-next')

  let playlist = null
  let playlistIndex = 0
  let transitioning = false

  let lastFocusedElement = null
  let neighborTimer = null
  let transitionTimer = null

  function cancelPendingImages() {
    clearTimeout(neighborTimer)
    clearTimeout(transitionTimer)
    modalImage.onload = null
    transitioning = false
    modalImage.classList.remove('modal-exit-left', 'modal-exit-right', 'modal-enter-left', 'modal-enter-right')
  }
  const phoneLayout = window.matchMedia('(max-width: 768px)')
  const updateArtworkSize = () => {
    if (playlist && modal.style.display === 'flex') {
      cancelPendingImages()
      showItem(playlistIndex, 0)
    }
  }
  phoneLayout.addEventListener('change', updateArtworkSize)
  window._modalCleanup = () => {
    cancelPendingImages()
    modalScroll.destroy()
    phoneLayout.removeEventListener('change', updateArtworkSize)
  }

  // CPU idle time does not imply spare network capacity. Only warm nearby
  // images on hover-capable devices, after the selected artwork has loaded.
  function setArtwork(item, index) {
    modalImage.onload = () => {
      modalImage.onload = null
      if (!canPrefetchImages()) return
      neighborTimer = setTimeout(() => {
        if (!playlist || playlist[index] !== item || playlistIndex !== index) return
        for (const offset of [-1, 1]) {
          const neighbor = playlist[(index + offset + playlist.length) % playlist.length]
          if (neighbor && neighbor !== item) {
            const image = new Image()
            image.fetchPriority = 'low'
            image.src = galleryImageSource(neighbor)
          }
        }
      }, 300)
    }
    modalImage.fetchPriority = 'high'
    modalImage.decoding = 'async'
    modalImage.src = galleryImageSource(item)
    modalImage.alt = item.title
    if (modalImage.complete && modalImage.naturalWidth) modalImage.onload?.()
  }

  // Scan description HTML for quoted strings that match a gallery title in the
  // current playlist, and wrap them in a <button> that jumps the carousel there.
  // Only activates in carousel mode (playlist !== null).
  function linkifyDescRefs(html) {
    if (!playlist) return html
    const titleMap = new Map(playlist.map((it, i) => [it.title, i]))
    return html.replace(/(?<!=)"([^"<>]+)"/g, (match, inner) => {
      const idx = titleMap.get(inner)
      if (idx === undefined || idx === playlistIndex) return match
      return `<button class="gallery-xref" data-idx="${idx}" aria-label="Jump to ${inner} in gallery">${match}</button>`
    })
  }

  function closeModal() {
    cancelPendingImages()
    modalScroll.unlock()
    modal.style.display = 'none'
    modalImage.removeAttribute('src')
    modalTitle.innerHTML = ''
    modalDescription.innerHTML = ''
    playlist = null
    if (prevBtn) prevBtn.style.display = 'none'
    if (nextBtn) nextBtn.style.display = 'none'
    // Return focus to the element that triggered the modal
    lastFocusedElement?.focus({ preventScroll: true })
  }

  function showItem(index, dir) {
    if (!playlist) return
    const item = playlist[index]
    const reduceMotion = document.documentElement.classList.contains('reduce-motion')

    const original = item.original || (item.mobile ? item.full : null)
    const originalLink = original
      ? `<p><a href="${original}" target="_blank" rel="noopener noreferrer" class="original-link">↗ View full resolution</a></p>`
      : ''

    clearTimeout(neighborTimer)
    modalImage.onload = null

    if (!reduceMotion && dir !== 0) {
      const exitCls  = dir > 0 ? 'modal-exit-left'  : 'modal-exit-right'
      const enterCls = dir > 0 ? 'modal-enter-right' : 'modal-enter-left'
      modalImage.classList.add(exitCls)
      transitionTimer = setTimeout(() => {
        modalImage.classList.remove(exitCls)
        setArtwork(item, index)
        modalTitle.innerHTML = item.title
        modalDescription.innerHTML = linkifyDescRefs(item.description + originalLink)
        if (window.MathJax?.typesetPromise) MathJax.typesetPromise([modalDescription]).then(() => removeMathTabIndex(modalDescription)).catch(console.error)
        modalImage.classList.add(enterCls)
        modalImage.addEventListener('animationend', () => modalImage.classList.remove(enterCls), { once: true })
        transitioning = false
      }, 200)
    } else {
      setArtwork(item, index)
      modalTitle.innerHTML = item.title
      modalDescription.innerHTML = linkifyDescRefs(item.description + originalLink)
      if (window.MathJax?.typesetPromise) MathJax.typesetPromise([modalDescription]).then(() => removeMathTabIndex(modalDescription)).catch(console.error)
      transitioning = false
    }
  }

  function navigate(dir) {
    if (!playlist || transitioning) return
    transitioning = true
    playlistIndex = ((playlistIndex + dir) % playlist.length + playlist.length) % playlist.length
    showItem(playlistIndex, dir)
  }

  // Replace close button to remove old listeners
  const oldClose = modal.querySelector('.close')
  const newClose = oldClose.cloneNode(true)
  oldClose.parentNode.replaceChild(newClose, oldClose)
  newClose.addEventListener('click', closeModal)

  modal.onclick = (e) => { if (e.target === modal) closeModal() }

  // Delegated click handler for cross-reference buttons injected by linkifyDescRefs().
  // Remove the old handler first so setupModal() calls don't stack listeners.
  if (modalDescription._xrefHandler) {
    modalDescription.removeEventListener('click', modalDescription._xrefHandler)
  }
  modalDescription._xrefHandler = (e) => {
    const btn = e.target.closest('.gallery-xref')
    if (!btn || !playlist || transitioning) return
    const idx = parseInt(btn.dataset.idx, 10)
    if (isNaN(idx) || idx < 0 || idx >= playlist.length) return
    transitioning = true
    const dir = idx > playlistIndex ? 1 : -1
    playlistIndex = idx
    showItem(playlistIndex, dir)
  }
  modalDescription.addEventListener('click', modalDescription._xrefHandler)

  // Arrow buttons are persistent DOM nodes — remove old listeners before adding new ones
  if (prevBtn) {
    if (prevBtn._clickHandler) prevBtn.removeEventListener('click', prevBtn._clickHandler)
    prevBtn._clickHandler = (e) => { e.stopPropagation(); navigate(-1) }
    prevBtn.addEventListener('click', prevBtn._clickHandler)
  }
  if (nextBtn) {
    if (nextBtn._clickHandler) nextBtn.removeEventListener('click', nextBtn._clickHandler)
    nextBtn._clickHandler = (e) => { e.stopPropagation(); navigate(1) }
    nextBtn.addEventListener('click', nextBtn._clickHandler)
  }

  const modalContent = modal.querySelector('.modal-content')

  // Single-image modal (research, OEIS, etc.)
  window._openModal = (fullImage, title, description) => {
    cancelPendingImages()
    lastFocusedElement = document.activeElement
    playlist = null
    modalContent?.classList.remove('modal-carousel')
    modal.style.display = 'flex'
    modalScroll.lock()
    modalImage.src = fullImage
    modalImage.alt = title
    modalTitle.innerHTML = title
    modalDescription.innerHTML = description
    if (prevBtn) prevBtn.style.display = 'none'
    if (nextBtn) nextBtn.style.display = 'none'
    if (window.MathJax?.typesetPromise) MathJax.typesetPromise([modalDescription]).then(() => removeMathTabIndex(modalDescription)).catch(console.error)
    // Move focus into the modal for keyboard/screen-reader users.
    // Focusing the backdrop (not .close) avoids a visible focus ring on open.
    modal.focus({ preventScroll: true })
  }

  // Gallery carousel modal
  window._openGallery = (items, startIndex) => {
    cancelPendingImages()
    lastFocusedElement = document.activeElement
    playlist = items
    playlistIndex = startIndex
    modalContent?.classList.add('modal-carousel')
    modal.style.display = 'flex'
    modalScroll.lock()
    if (prevBtn) prevBtn.style.display = 'flex'
    if (nextBtn) nextBtn.style.display = 'flex'
    showItem(playlistIndex, 0)
    // Move focus into the modal for keyboard/screen-reader users.
    // Focusing the backdrop (not .close) avoids a visible focus ring on open.
    modal.focus({ preventScroll: true })
  }

  // Escape / arrow keys — replace handler each time so it closes over current navigate/closeModal
  if (window._modalKeyHandler) {
    document.removeEventListener('keydown', window._modalKeyHandler)
  }
  window._modalKeyHandler = (e) => {
    if (modal.style.display !== 'flex') return
    if (e.key === 'Escape') { closeModal(); return }
    if (e.key === 'ArrowLeft')  { navigate(-1); return }
    if (e.key === 'ArrowRight') { navigate(1); return }
    if (e.key === 'Tab') {
      // Focus trap: keep keyboard navigation inside the modal while it is open
      const closeBtnEl = modal.querySelector('.close')
      const focusable = [
        ...(prevBtn?.style.display !== 'none' ? [prevBtn] : []),
        closeBtnEl,
        ...Array.from(modalDescription.querySelectorAll('a[href]')),
        ...(nextBtn?.style.display !== 'none' ? [nextBtn] : []),
      ].filter(Boolean)
      if (focusable.length === 0) return
      const first = focusable[0]
      const last  = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault(); first.focus()
      }
    }
  }
  document.addEventListener('keydown', window._modalKeyHandler)
}

// Full transitive dependency list for routes with deep import trees.
// Injecting modulepreload for all of them on hover collapses the waterfall
// so every module starts downloading in parallel instead of in 3 waves.
const routeDeps = {
  '/hodge': [
    '/pages/hodge.js',
    '/hodge/scripts.js',
    '/components/hodge/completeIntersection.js',
    '/components/hodge/abelianVariety.js',
    '/components/hodge/grassmannian.js',
    '/components/hodge/twisted.js',
    '/components/hodge/productGrassmannian.js',
    '/components/hodge/chiGrassmannianCI.js',
    '/components/hodge/chiProductCI.js',
    '/components/hodge/abelianVarietyHodgeNumbers.js',
    '/components/hodge/grassmannianHodge.js',
    '/components/hodge/twistedHodge.js',
    '/components/hodge/hodgeCIWorker.js',
    // flag.js + flagHodge.js + flagChi.js deferred until user clicks Flag Varieties
  ],
}

// Prefetch a route's JS module and any images it declares
const prefetched = new Set()
export function prefetchRoute(path) {
  path = normalizePath(path)
  if (prefetched.has(path)) return
  prefetched.add(path)

  // Inject modulepreload for the full dep tree so all modules download in parallel
  const deps = routeDeps[path]
  if (deps) {
    deps.forEach(href => {
      if (document.querySelector(`link[href="${href}"]`)) return
      const link = document.createElement('link')
      link.rel = 'modulepreload'
      link.href = href
      document.head.appendChild(link)
    })
  }

  const loader = routes[path]
  if (loader) loader().then(mod => mod.prefetch?.()).catch(console.error)
}

let navigating = false

export async function navigate(path, pushState = true) {
  if (navigating) return
  navigating = true
  try {
  path = normalizePath(path)

  const transitionType = getTransitionType(currentPath, path)
  const exitClass   = transitionType > 0 ? 'exiting-left'       : transitionType < 0 ? 'exiting-right'      : 'exiting'
  const enterClass  = transitionType > 0 ? 'entering-from-right' : transitionType < 0 ? 'entering-from-left' : 'entering'

  const loader = routes[path] || routes['/']
  let mod
  try {
    mod = await loader()
  } catch (err) {
    console.error('Failed to load page:', err)
    const app = document.getElementById('app')
    if (app) {
      app.style.opacity = ''
      app.innerHTML = `<section class="section"><p class="error">Failed to load this page. Please refresh and try again.</p></section>`
    }
    return
  }

  const app = document.getElementById('app')

  // Run any page cleanup registered by the previous page
  if (window._pageCleanup) {
    window._pageCleanup()
    window._pageCleanup = null
  }

  // Close any open modal before the content swap — modals live in index.html
  // outside #app so they persist across SPA navigations unless explicitly closed.
  window._modalCleanup?.()
  const modal = document.getElementById('image-modal')
  if (modal) modal.style.display = 'none'

  const reduceMotion = document.documentElement.classList.contains('reduce-motion')

  // Exit animation (skip on initial load or when reduce motion is enabled)
  if (currentPath !== null && !reduceMotion) {
    app.classList.add(exitClass)
    await new Promise(r => setTimeout(r, 160))
    app.classList.remove(exitClass)
  }

  // Hold opacity at 0 during content swap to prevent flash
  app.style.opacity = '0'
  app.innerHTML = mod.render()
  app.style.opacity = ''
  currentPath = path

  if (pushState) {
    history.pushState({ path }, '', path)
  }

  document.title = pageTitles[path] || 'Andy Huchala'
  updateActiveNav(path)
  setupModal()

  // Enter animation (skip when reduce motion is enabled)
  if (!reduceMotion) {
    app.classList.add(enterClass)
    app.addEventListener('animationend', () => app.classList.remove(enterClass), { once: true })
  }

  // Run page-specific init (dynamic content, event listeners)
  if (mod.init) mod.init()

  // Re-typeset MathJax
  if (window.MathJax?.typesetPromise) {
    MathJax.typesetPromise([app]).then(() => removeMathTabIndex(app)).catch(console.error)
  } else {
    window.addEventListener('mathjax-ready', () => MathJax.typesetPromise([app]).then(() => removeMathTabIndex(app)).catch(console.error), { once: true })
  }

  window.scrollTo(0, 0)
  } finally {
    navigating = false
  }
}
