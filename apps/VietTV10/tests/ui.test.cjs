assert.match(main,/onThumbnail: tv\.stop\(\)/);
assert.doesNotMatch(main,/onInvisible: tv\.stop\(\)/);
// Handlers with a ";" between them on one line fail to parse on the device: one brace block each.
assert.doesNotMatch(main,/on\w+: [^{\r\n]*; on\w+:/);