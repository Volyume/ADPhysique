// The kit joins a figure and its unit with a no-break space (T in kit/Type.js, LOC-768 item 60).
// These suites compare the words on a frame, so they read that space as the ordinary one it looks like.
module.exports = { plain: (s) => s.replace(/ /g, ' ') };
