// Runs before the first paint so the page never flashes the wrong theme or colours.
;(function () {
  var saved = null
  var css = null
  try {
    // Staff can always choose for themselves. Visitors can while the site has its light and dark button.
    var free = /^\/(admin|preview)(\/|$)/.test(location.pathname) || localStorage.getItem('raupam-theme-switch') !== 'off'
    saved = (free && localStorage.getItem('raupam-theme')) || localStorage.getItem('raupam-default-theme')
    css = localStorage.getItem('raupam-theme-css')
  } catch (error) {}
  var root = document.documentElement

  // The opening picture is the first thing anyone looks for, so it is asked for before the app is.
  if (location.pathname === '/') {
    var art = function (name) {
      var at = function (width) {
        return '/images/derived/' + name + '-' + width + '.webp ' + width + 'w'
      }
      return { src: '/images/derived/' + name + '-1600.webp', srcSet: [640, 1024, 1600].map(at).join(', ') }
    }
    var pictures = [art('mural'), art('sketch')]
    try {
      pictures = JSON.parse(localStorage.getItem('raupam-hero')) || pictures
    } catch (error) {}
    pictures.forEach(function (picture) {
      var link = document.createElement('link')
      link.rel = 'preload'
      link.as = 'image'
      link.fetchPriority = 'high'
      if (picture.srcSet) {
        link.imageSrcset = picture.srcSet
        link.imageSizes = '(min-width: 1280px) 62vw, 100vw'
      }
      link.href = picture.src
      document.head.appendChild(link)
    })
  }

  var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  root.classList.toggle('dark', dark)
  if (!css) return
  try {
    // The app writes this from checked settings, and takes the same sheet over once it runs.
    var sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [sheet]
    document.querySelector('meta[name="theme-color"]').setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
  } catch (error) {}
})()
