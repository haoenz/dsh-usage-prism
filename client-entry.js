import { plugin } from './dashboard.js'
import { makeCharts, activityLevels } from './charts.js'
import { createHabitView } from './habit-view.js'
import { createTrend, readTrend, resolveGrain } from './trend.js'
import strings from './strings.json'
export function create(React) {
  return plugin(React, PRISM_CSS, strings, makeCharts, {
    createTrend,
    readTrend,
    resolveGrain,
    createHabitView,
    activityLevels,
  })
}
