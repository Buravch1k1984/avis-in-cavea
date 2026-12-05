import './style.css'

const modules = import.meta.glob('./assets/sketches/*.{jpg,jpeg,png,webp,avif,gif,svg}', {
  eager: true,
  import: 'default'
})

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const sources = Object.keys(modules)
  .sort((a, b) => collator.compare(a, b))
  .map((path) => modules[path])

const grid = document.getElementById('grid')
const pager = document.getElementById('pager')
const prevBtn = document.getElementById('prev')
const nextBtn = document.getElementById('next')
const viewer = document.getElementById('viewer')
const viewerImage = document.getElementById('viewer-image')
const viewerClose = document.getElementById('viewer-close')
const viewerPrev = document.getElementById('viewer-prev')
const viewerNext = document.getElementById('viewer-next')

const desktopQuery = window.matchMedia('(min-width: 768px)')

const GAP = 10

let items = []
let page = 0
let pages = [[]]
let viewerIndex = 0

const perPage = () => (desktopQuery.matches ? 6 : 4)

function measure(src) {
  return new Promise((resolve) => {
    const probe = new Image()
    probe.onload = () => resolve({ src, aspect: probe.naturalWidth / probe.naturalHeight || 1 })
    probe.onerror = () => resolve({ src, aspect: 1 })
    probe.src = src
  })
}

function chunk(list, size) {
  const result = []
  for (let i = 0; i < list.length; i += size) result.push(list.slice(i, i + size))
  return result.length ? result : [[]]
}

function renderPager() {
  pager.replaceChildren()
  pages.forEach((_, index) => {
    if (index > 0) {
      const dot = document.createElement('span')
      dot.className = 'pager-dot'
      dot.textContent = '.'
      pager.append(dot)
    }
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'pager-num'
    button.textContent = String(index + 1)
    button.setAttribute('aria-current', index === page ? 'page' : 'false')
    button.setAttribute('aria-label', `Page ${index + 1}`)
    button.addEventListener('click', () => goTo(index))
    pager.append(button)
  })
  prevBtn.disabled = page === 0
  nextBtn.disabled = page >= pages.length - 1
}

function balancedRows(list, rowCount) {
  const rows = []
  const base = Math.floor(list.length / rowCount)
  let extra = list.length % rowCount
  let cursor = 0

  for (let r = 0; r < rowCount; r++) {
    const size = base + (extra > 0 ? 1 : 0)
    if (extra > 0) extra--
    rows.push(list.slice(cursor, cursor + size))
    cursor += size
  }

  return rows
}

function measureRows(rows, width) {
  const heights = rows.map(
    (row) => (width - GAP * (row.length - 1)) / row.reduce((sum, item) => sum + item.aspect, 0)
  )
  const total = heights.reduce((a, b) => a + b, 0) + GAP * (rows.length - 1)
  return { heights, total }
}

function chooseLayout(list, width, height) {
  let best = null

  for (let rowCount = 1; rowCount <= list.length; rowCount++) {
    const rows = balancedRows(list, rowCount)
    const { heights, total } = measureRows(rows, width)
    const overflow = total > height ? total - height : 0
    const waste = total > height ? 0 : height - total
    const score = overflow * 1.6 + waste

    if (!best || score < best.score) {
      best = { rows, heights, total, score }
    }
  }

  return best
}

function renderGrid() {
  grid.replaceChildren()

  const list = pages[page]
  const width = grid.clientWidth || 1
  const height = grid.clientHeight || 1
  const layout = chooseLayout(list, width, height)

  const shrink = layout.total > height ? height / layout.total : 1

  let offset = page * perPage()

  layout.rows.forEach((row, rowIndex) => {
    const rowHeight = layout.heights[rowIndex] * shrink

    const rowEl = document.createElement('div')
    rowEl.className = 'sketch-row'
    rowEl.style.height = `${rowHeight}px`

    row.forEach((item) => {
      const index = offset++
      const card = document.createElement('button')
      card.type = 'button'
      card.className = 'sketch-card'
      card.style.width = `${item.aspect * rowHeight}px`
      card.setAttribute('aria-label', `Open sketch ${index + 1}`)

      const img = document.createElement('img')
      img.src = item.src
      img.alt = ''
      img.loading = 'lazy'
      img.decoding = 'async'

      card.append(img)
      card.addEventListener('click', () => openViewer(index))
      rowEl.append(card)
    })

    grid.append(rowEl)
  })
}

function layout() {
  pages = chunk(items, perPage())
  if (page >= pages.length) page = pages.length - 1
  renderPager()
  renderGrid()
}

function goTo(index) {
  if (index < 0 || index >= pages.length || index === page) return
  page = index
  renderPager()
  renderGrid()
}

function renderViewer() {
  viewerImage.src = items[viewerIndex].src
  viewerImage.alt = `Sketch ${viewerIndex + 1}`
  viewerPrev.disabled = viewerIndex === 0
  viewerNext.disabled = viewerIndex >= items.length - 1
}

function openViewer(index) {
  viewerIndex = index
  renderViewer()
  viewer.showModal()
}

function step(delta) {
  const target = viewerIndex + delta
  if (target < 0 || target >= items.length) return
  viewerIndex = target
  renderViewer()
}

prevBtn.addEventListener('click', () => goTo(page - 1))
nextBtn.addEventListener('click', () => goTo(page + 1))
viewerClose.addEventListener('click', () => viewer.close())
viewerPrev.addEventListener('click', () => step(-1))
viewerNext.addEventListener('click', () => step(1))

viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close()
})

document.addEventListener('keydown', (event) => {
  if (viewer.open) {
    if (event.key === 'ArrowLeft') step(-1)
    if (event.key === 'ArrowRight') step(1)
    return
  }
  if (event.key === 'ArrowLeft') goTo(page - 1)
  if (event.key === 'ArrowRight') goTo(page + 1)
})

let touchStartX = null

grid.addEventListener('touchstart', (event) => {
  touchStartX = event.changedTouches[0].clientX
}, { passive: true })

grid.addEventListener('touchend', (event) => {
  if (touchStartX === null) return
  const delta = event.changedTouches[0].clientX - touchStartX
  touchStartX = null
  if (Math.abs(delta) < 45) return
  goTo(delta < 0 ? page + 1 : page - 1)
})

desktopQuery.addEventListener('change', () => {
  page = Math.floor((page * 4) / perPage())
  layout()
})

let resizeFrame = 0
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(renderGrid)
})

async function main() {
  items = await Promise.all(sources.map(measure))
  layout()
}

main()
