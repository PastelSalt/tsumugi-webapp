// Mouse dragging on the chart: bars, tasks onto milestones, and the chart itself. Escape cancels a drag.
// Adapted from the owner's Resync project. Touch and pen keep their normal scrolling.
import { useEffect, useRef, useState } from 'react'

/** Pointer movement below this many pixels is a click. */
const CLICK_SLOP = 5
const EDGE = 40
const STEP = 12

const isMouse = (event) => event.pointerType === 'mouse' && event.button === 0

/** Listens on the window for the length of one drag, and tidies up however it ends. */
function track({ onMove, onUp, onCancel }) {
  const move = (e) => { if (e.buttons === 0) stop(true); else onMove(e) } // the button was released where we did not hear it
  const up = (e) => { stop(false); onUp(e) }
  const cancel = () => stop(true)
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(true) } }
  function stop(cancelled) {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('blur', cancel)
    window.removeEventListener('keydown', key, true)
    if (cancelled) onCancel()
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('blur', cancel)
  window.addEventListener('keydown', key, true)
  return () => stop(true)
}

export function useBarDrag({ scroller, nameWidth, dayWidth, range, draggedDates, dragModeAt, onDrop }) {
  const [preview, setPreview] = useState(null)
  const dragged = useRef(false)
  const stop = useRef(null)
  useEffect(() => () => stop.current?.(), [])

  const start = (item, event) => {
    if (!isMouse(event)) return
    event.preventDefault()
    const box = event.currentTarget.getBoundingClientRect()
    const mode = dragModeAt(event.clientX - box.left, box.width)
    const element = scroller.current
    const from = { x: event.clientX, scroll: element.scrollLeft }
    let moved = false
    let next = null
    dragged.current = false
    stop.current = track({
      onMove: (e) => {
        moved ||= Math.abs(e.clientX - from.x) >= CLICK_SLOP
        if (!moved) return
        // Near a side the chart scrolls along.
        const view = element.getBoundingClientRect()
        if (e.clientX > view.right - EDGE) element.scrollLeft += STEP
        else if (e.clientX < view.left + nameWidth + EDGE) element.scrollLeft -= STEP
        const days = Math.round((e.clientX - from.x + element.scrollLeft - from.scroll) / dayWidth)
        next = draggedDates(item, mode, days, range)
        setPreview({ id: item.task.id, ...next, x: e.clientX, y: e.clientY })
      },
      onUp: () => {
        setPreview(null)
        if (!moved) return
        dragged.current = true // so that letting go does not also open the task
        if (next && (next.from !== item.from || next.to !== item.to)) onDrop(item.task, next)
      },
      onCancel: () => { setPreview(null); dragged.current = moved },
    })
  }

  return {
    preview,
    start,
    /** True once after a drag, for the click that follows it. */
    wasDragged: () => { const value = dragged.current; dragged.current = false; return value },
  }
}

/** Rows name their milestone in `data-group`; a task let go on one moves there. */
export function useRowDrag({ scroller, onDrop }) {
  const [drag, setDrag] = useState(null)
  const stop = useRef(null)
  useEffect(() => () => stop.current?.(), [])

  const groupAt = (x, y) => {
    const row = document.elementFromPoint(x, y)?.closest('[data-group]')
    return row && scroller.current?.contains(row) ? row.dataset.group : null
  }

  const start = (task, event) => {
    if (!isMouse(event)) return
    event.preventDefault()
    const from = { x: event.clientX, y: event.clientY }
    let moved = false
    stop.current = track({
      onMove: (e) => {
        moved ||= Math.hypot(e.clientX - from.x, e.clientY - from.y) >= CLICK_SLOP
        if (!moved) return
        // Near the top or bottom the chart scrolls; when it cannot, the page does.
        const element = scroller.current
        const view = element.getBoundingClientRect()
        const step = e.clientY > Math.min(view.bottom, window.innerHeight) - EDGE ? STEP : e.clientY < Math.max(view.top, 0) + EDGE * 2 ? -STEP : 0
        if (step) {
          const before = element.scrollTop
          element.scrollTop += step
          if (element.scrollTop === before) window.scrollBy(0, step)
        }
        setDrag({ task, x: e.clientX, y: e.clientY, target: groupAt(e.clientX, e.clientY) })
      },
      onUp: (e) => {
        setDrag(null)
        const target = moved ? groupAt(e.clientX, e.clientY) : null
        if (target) onDrop(task, target)
      },
      onCancel: () => setDrag(null),
    })
  }
  return { drag, start }
}

/** Dragging empty chart space moves along it. */
export function usePan(scroller) {
  return (event) => {
    if (!isMouse(event) || event.target.closest('button, a, input, label, .gantt__grip, .gantt__name')) return
    const element = scroller.current
    const box = element.getBoundingClientRect()
    if (event.clientY > box.top + element.clientHeight || event.clientX > box.left + element.clientWidth) return // the scrollbars
    event.preventDefault()
    const from = { x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop }
    element.classList.add('gantt__scroll--panning')
    const end = () => element.classList.remove('gantt__scroll--panning')
    track({
      onMove: (e) => { element.scrollLeft = from.left - (e.clientX - from.x); element.scrollTop = from.top - (e.clientY - from.y) },
      onUp: end,
      onCancel: end,
    })
  }
}
