// The kit joins a figure and its unit with a no-break space (T in kit/Type.js, LOC-768 item 60), and gives a web address
// zero-width break points after its dots (LOC-768 round 3d, LOC-800).
// These suites compare the words on a frame, so they read the first as the ordinary space it looks like and drop the second.
module.exports = { plain: (s) => s.replace(/\u00A0/g, ' ').replace(/\u200B/g, '') };
