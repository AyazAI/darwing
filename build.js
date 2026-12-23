// node build.js: glue the parts into one index.html that works offline.
const fs = require('fs'), read = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
const face = (name, file, w) => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${fs.readFileSync(__dirname + '/font/' + file).toString('base64')}) format("woff2");font-weight:${w};font-display:block}`;
const js = ['plane', 'flight', 'evolve', 'draw', 'page'].map(f => read(`src/${f}.js`)).join('\n');
fs.writeFileSync(__dirname + '/index.html', read('src/index.src.html')
  .replace('/*FONTS*/', () => face('Sofia Sans Extra Condensed', 'sofia-extra-condensed.woff2', '100 1000') + face('Sofia Sans', 'sofia-sans.woff2', '100 1000'))
  .replace('/*SCRIPTS*/', () => js));
