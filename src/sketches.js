import './style.css'

const modules = import.meta.glob('./assets/sketches/*.{jpg,jpeg,png,webp,avif,gif,svg}', {
  eager: true,
  import: 'default'
})

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

const images = Object.keys(modules)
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
const perPage = () => (desktopQuery.matches ? 6 : 4)

let page = 0
let pages = [[]]
let viewerIndex = 0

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

function renderGrid() {
  grid.replaceChildren()
  pages[page].forEach((src, slot) => {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'sketch-card min-h-0 min-w-0'
    card.setAttribute('aria-label', `Open sketch ${page * perPage() + slot + 1}`)

    const img = document.createElement('img')
    img.src = src
    img.alt = ''
    img.loading = 'lazy'
    img.decoding = 'async'
    img.className = 'block h-full w-full object-contain'

    card.append(img)
    card.addEventListener('click', () => openViewer(page * perPage() + slot))
    grid.append(card)
  })
}

function layout() {
  pages = chunk(images, perPage())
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
  viewerImage.src = images[viewerIndex]
  viewerImage.alt = `Sketch ${viewerIndex + 1}`
  viewerPrev.disabled = viewerIndex === 0
  viewerNext.disabled = viewerIndex >= images.length - 1
}

function openViewer(index) {
  viewerIndex = index
  renderViewer()
  viewer.showModal()
}

function step(delta) {
  const target = viewerIndex + delta
  if (target < 0 || target >= images.length) return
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
  page = Math.floor(page * 4 / perPage())
  layout()
})

layout()
