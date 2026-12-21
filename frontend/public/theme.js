// Runs before the first paint so the page never flashes the wrong theme.
;(function () {
  var saved = null
  try {
    saved = localStorage.getItem('raupam-theme') || localStorage.getItem('raupam-default-theme')
  } catch (error) {}
  var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
})()
