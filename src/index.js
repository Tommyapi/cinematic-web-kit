// CommonJS entry for tooling and tests. In a browser, load the individual files from src/ with <script> tags instead.
module.exports = {
  counter: require('./counter.js'),
  zoomPullback: require('./zoom-pullback.js'),
  arcCarousel: require('./arc-carousel.js'),
  glassTilt: require('./glass-tilt.js'),
  fanDeck: require('./fan-deck.js'),
  cursorSwarm: require('./cursor-swarm.js'),
  scrollScrub: require('./scroll-scrub.js')
};
