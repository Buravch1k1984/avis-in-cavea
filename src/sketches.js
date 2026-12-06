import './style.css'
import order from './sketches-order.json'

const modules = import.meta.glob(
  '../скетчи/*.{jpg,jpeg,png,webp,avif,gif,svg,JPG,JPEG,PNG,WEBP,AVIF,GIF,SVG}',
  {
    eager: true,
    import: 'default'
  }
)

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const rank = new Map(order.map((name, index) => [name, index]))
const rankOf = (path) => {
  const name = path.split('/').pop()
  return rank.has(name) ? rank.get(name) : -1
}

const sources = Object.keys(modules)
  .sort((a, b) => {
    const delta = rankOf(a) - rankOf(b)
    return delta !== 0 ? delta : collator.compare(a, b)
  })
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

const GAP_DESKTOP = 34
const GAP_MOBILE = 10
const INSET = 0.9
const OFFSETS = [0, -16, 12, -7]

let items = []
let page = 0
let pages = [[]]
let viewerIndex = 0
let lastPerPage = 1

const perPage = () => (desktopQuery.matches ? 6 : 4)
const gap = () => (desktopQuery.matches ? GAP_DESKTOP : GAP_MOBILE)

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

function columnCount(total) {
  if (desktopQuery.matches) {
    if (total <= 2) return total
    return total <= 6 ? 3 : 4
  }
  return total <= 1 ? 1 : 2
}

function distribute(list) {
  const count = columnCount(list.length)
  const columns = Array.from({ length: count }, () => [])
  const loads = new Array(count).fill(0)

  list.forEach((item) => {
    let target = 0
    for (let i = 1; i < count; i++) if (loads[i] < loads[target]) target = i
    columns[target].push(item)
    loads[target] += 1 / item.aspect
  })

  return columns.filter((column) => column.length > 0)
}

function solveWidths(columns, width) {
  const space = gap()
  const sums = columns.map((column) => column.reduce((acc, item) => acc + 1 / item.aspect, 0))
  const inner = columns.reduce((acc, column, i) => acc + space * (column.length - 1) / sums[i], 0)
  const denom = sums.reduce((acc, sum) => acc + 1 / sum, 0)
  const height = (width - space * (columns.length - 1) + inner) / denom

  return { widths: sums.map((sum, i) => (height - space * (columns[i].length - 1)) / sum), height }
}

function renderPager() {
  const mobile = !desktopQuery.matches
  const visible = pages.length > 1

  pager.hidden = !visible
  prevBtn.hidden = mobile
  nextBtn.hidden = mobile

  pager.replaceChildren()
  if (!visible) return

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

function makeCard(item) {
  const card = document.createElement('button')
  card.type = 'button'
  card.className = 'sketch-card'
  card.setAttribute('aria-label', `Open sketch ${item.index + 1}`)

  const img = document.createElement('img')
  img.src = item.src
  img.alt = ''
  img.loading = 'lazy'
  img.decoding = 'async'

  card.append(img)
  card.addEventListener('click', () => openViewer(item.index))

  return card
}

function renderGrid() {
  grid.replaceChildren()

  const width = grid.clientWidth || 1
  const height = grid.clientHeight || 1

  const list = pages[page].map((item, slot) => ({ ...item, index: page * perPage() + slot }))

  const columns = distribute(list)
  const solved = solveWidths(columns, desktopQuery.matches ? width * INSET : width)
  const shrink = solved.height > height ? height / solved.height : 1

  const shifts = desktopQuery.matches ? OFFSETS : [0, 0]
  columns.forEach((column, index) => {
    const columnEl = document.createElement('div')
    columnEl.className = 'sketch-column'
    columnEl.style.width = `${solved.widths[index] * shrink}px`
    columnEl.style.setProperty('--shift', `${shifts[index % shifts.length]}px`)

    column.forEach((item) => columnEl.append(makeCard(item)))

    grid.append(columnEl)
  })
}

function layout() {
  lastPerPage = perPage()
  pages = chunk(items, lastPerPage)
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
  page = Math.floor((page * lastPerPage) / perPage())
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
