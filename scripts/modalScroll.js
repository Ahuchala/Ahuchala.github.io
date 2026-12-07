// Keep the page still (including on iOS), while retaining native scrolling in
// the modal's text. Gestures over the artwork/backdrop scroll that same panel.
export function setupModalScroll(modal) {
  let restorePage = null
  let touch = null
  const scrollPanel = () => modal.querySelector('.modal-content.modal-carousel .modal-text') ||
    modal.querySelector('.modal-content')

  function lock() {
    if (restorePage) return
    const { scrollX, scrollY } = window
    const body = document.body
    const root = document.documentElement
    const width = body.getBoundingClientRect().width
    const properties = ['position', 'top', 'left', 'width']
    const saved = properties.map(key => [key, body.style.getPropertyValue(key), body.style.getPropertyPriority(key)])
    const overflow = [root.style.getPropertyValue('overflow'), root.style.getPropertyPriority('overflow')]
    body.style.position = 'fixed'
    body.style.top = `${-scrollY}px`
    body.style.left = `${-scrollX}px`
    body.style.width = `${width}px`
    root.style.overflow = 'hidden'
    restorePage = () => {
      for (const [key, value, priority] of saved) body.style.setProperty(key, value, priority)
      root.style.setProperty('overflow', ...overflow)
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' })
    }
  }

  function unlock() {
    restorePage?.()
    restorePage = null
    touch = null
  }

  function wheel(event) {
    if (!restorePage || event.ctrlKey) return // Preserve pinch-to-zoom.
    const panel = scrollPanel()
    if (!panel || panel.contains(event.target)) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? panel.clientHeight : 1
    panel.scrollBy(event.deltaX * unit, event.deltaY * unit)
  }

  function touchStart(event) {
    touch = event.touches.length === 1
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
      : null
  }

  function touchMove(event) {
    if (!restorePage || !touch || event.touches.length !== 1) return
    const next = event.touches[0]
    const dx = touch.x - next.clientX
    const dy = touch.y - next.clientY
    touch = { x: next.clientX, y: next.clientY }
    const panel = scrollPanel()
    if (!panel || panel.contains(event.target)) return
    event.preventDefault()
    panel.scrollBy(dx, dy)
  }

  function keyDown(event) {
    if (!restorePage || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target.closest('input, textarea, select, [contenteditable="true"]')) return
    // Space on a focused button/link must keep its normal activation behavior.
    if (event.key === ' ' && event.target.closest('button, a')) return
    const panel = scrollPanel()
    if (!panel) return
    const delta = {
      ArrowDown: 40, ArrowUp: -40,
      PageDown: panel.clientHeight * 0.9, PageUp: -panel.clientHeight * 0.9,
      ' ': panel.clientHeight * 0.9 * (event.shiftKey ? -1 : 1),
      Home: -panel.scrollHeight, End: panel.scrollHeight,
    }[event.key]
    if (delta === undefined) return
    event.preventDefault()
    panel.scrollBy(0, delta)
  }

  modal.addEventListener('wheel', wheel, { passive: false })
  modal.addEventListener('touchstart', touchStart, { passive: true })
  modal.addEventListener('touchmove', touchMove, { passive: false })
  modal.addEventListener('keydown', keyDown)
  return {
    lock, unlock,
    destroy() {
      unlock()
      modal.removeEventListener('wheel', wheel)
      modal.removeEventListener('touchstart', touchStart)
      modal.removeEventListener('touchmove', touchMove)
      modal.removeEventListener('keydown', keyDown)
    },
  }
}
