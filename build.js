import {readFileSync,writeFileSync} from 'node:fs'
const read = p=>readFileSync(new URL(p,import.meta.url),'utf8')
const source=[
  '// Generated with npm run build. Edit dashboard.js, charts.js, trend.js, habit-view.js, strings.json and style.css.',
  `window.__ModuleLoader__.load({id:'${JSON.parse(read('package.json')).name}',factory(require){`,
  `const React=require('react'), css=${JSON.stringify(read('style.css'))}, strings=${read('strings.json')};`,
  read('charts.js').replaceAll('export function ','function '),
  read('trend.js').replaceAll('export function ','function '),
  read('habit-view.js').replaceAll('export function ','function '),
  read('dashboard.js').replaceAll('export function ','function '),
  'return plugin(React,css,strings,makeCharts,{createTrend,readTrend,resolveGrain,createHabitView,activityLevels});}});',''
].join('\n')
writeFileSync(new URL('client.js',import.meta.url),source)
