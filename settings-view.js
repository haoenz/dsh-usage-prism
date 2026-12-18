// Preferences controls: display, sidebar items, excluded billing providers and model matching.
import { CNY_PER_USD } from './display.js'
const DIGITS = [2, 3, 4]
const CURRENCIES = ['CNY', 'USD']

export function createSettingsView(React) {
  const { createElement: h, useId, useMemo, useState } = React

  function Field({ label, children }) {
    return h('label', { className: 'pref-field' }, h('span', null, label), children)
  }

  function Check({ label, checked, disabled, title, onChange }) {
    const id = useId()
    return h(
      'label',
      {
        className: 'pref-check',
        htmlFor: id,
        title,
        'data-disabled': disabled ? 'true' : undefined,
      },
      h('input', {
        id,
        type: 'checkbox',
        checked: !!checked,
        disabled: !!disabled,
        onChange: (e) => {
          if (!disabled) onChange(e.target.checked)
        },
      }),
      h('span', null, label),
    )
  }

  function Select({ label, value, options, onChange }) {
    return h(
      Field,
      { label },
      h(
        'select',
        { value: value ?? '', onChange: (e) => onChange(e.target.value) },
        options.map((o) => h('option', { key: String(o.value), value: o.value }, o.label)),
      ),
    )
  }

  function DisplaySection({ t, prefs, change }) {
    const currency = prefs.currency === 'USD' ? 'USD' : 'CNY'
    const digits = DIGITS.includes(prefs.digits) ? prefs.digits : 2
    return h(
      'section',
      { className: 'usi-pref-section', 'data-section': 'display' },
      h('h2', null, t('prefDisplayTitle')),
      h(
        'div',
        { className: 'pref-grid' },
        h(Select, {
          label: t('prefCurrency'),
          value: currency,
          options: CURRENCIES.map((c) => ({
            value: c,
            label: t('prefCurrency_' + c),
          })),
          onChange: (v) => change('currency', v),
        }),
        h(Select, {
          label: t('prefDigits'),
          value: digits,
          options: DIGITS.map((n) => ({ value: n, label: t('prefDigits_' + n) })),
          onChange: (v) => change('digits', Number(v)),
        }),
        h(Check, {
          label: t('prefCompact'),
          checked: prefs.compact !== false,
          title: t('prefCompactHint'),
          onChange: (v) => change('compact', v),
        }),
      ),
      h('small', null, t('prefPriceNote') + '1 USD = ' + CNY_PER_USD + ' CNY'),
    )
  }

  function SidebarSection({ t, prefs, change }) {
    const tokens = prefs.showTokens !== false
    const cost = prefs.showCost !== false
    const requests = !!prefs.showRequests
    return h(
      'section',
      { className: 'usi-pref-section', 'data-section': 'sidebar' },
      h('h2', null, t('prefSidebarTitle')),
      h(
        'div',
        { className: 'pref-checks', role: 'group', 'aria-label': t('prefSidebarTitle') },
        h(Check, {
          label: t('prefShowTokens'),
          checked: tokens,
          disabled: tokens && !cost && !requests,
          onChange: (v) => change('showTokens', v),
        }),
        h(Check, {
          label: t('prefShowCost'),
          checked: cost,
          disabled: cost && !tokens && !requests,
          onChange: (v) => change('showCost', v),
        }),
        h(Check, {
          label: t('prefShowRequests'),
          checked: requests,
          disabled: requests && !cost && !tokens,
          onChange: (v) => change('showRequests', v),
        }),
      ),
      h('small', null, t('prefSidebarNote')),
    )
  }

  function ExcludedSection({ t, prefs, change, catalog }) {
    const excluded = useMemo(
      () =>
        Array.isArray(prefs.excluded)
          ? [...new Set(prefs.excluded.filter((x) => typeof x === 'string' && x))]
          : [],
      [prefs.excluded],
    )
    const current = catalog.providers ?? []
    const historical = useMemo(() => {
      const known = new Set(current)
      return excluded.filter((id) => !known.has(id))
    }, [excluded, current])
    const picked = new Set(excluded)
    // Toggle against the stored list so historical ids survive unrelated updates.
    const toggle = (id, on) => {
      if (on) {
        if (picked.has(id)) return
        change('excluded', [...excluded, id])
      } else {
        change(
          'excluded',
          excluded.filter((x) => x !== id),
        )
      }
    }
    const row = (id, keep) =>
      h(
        'li',
        {
          key: (keep ? 'old:' : 'new:') + id,
          className: 'pref-option' + (keep ? ' pref-option-history' : ''),
        },
        h(Check, {
          label: id,
          checked: picked.has(id),
          title: keep ? t('prefExcludedHistoryHint') : undefined,
          onChange: (v) => toggle(id, v),
        }),
        keep && h('small', { className: 'pref-tag' }, t('prefExcludedHistoryTag')),
      )
    const empty = !current.length && !historical.length
    return h(
      'section',
      { className: 'usi-pref-section', 'data-section': 'excluded' },
      h('h2', null, t('prefExcludedTitle') + (excluded.length ? ' · ' + excluded.length : '')),
      h('small', null, t('prefExcludedNote')),
      empty
        ? h('p', { className: 'muted' }, t('prefExcludedEmpty'))
        : h(
            'ul',
            { className: 'pref-options', 'aria-label': t('prefExcludedTitle') },
            current.map((id) => row(id, false)),
            historical.map((id) => row(id, true)),
          ),
    )
  }

  function AliasSection({ t, prefs, change, catalog }) {
    const models = catalog.models ?? []
    const targets = catalog.targets ?? []
    const stored =
      prefs.aliases && typeof prefs.aliases === 'object' && !Array.isArray(prefs.aliases) ? prefs.aliases : {}
    const entries = useMemo(
      () =>
        Object.entries(stored).filter(
          ([src, tgt]) => typeof src === 'string' && src && typeof tgt === 'string' && tgt,
        ),
      [stored],
    )
    const sources = useMemo(
      () => [...new Set([...models, ...entries.map(([src]) => src)])],
      [models, entries],
    )
    const [source, setSource] = useState('')
    const [target, setTarget] = useState('')
    const srcValue = sources.includes(source) ? source : ''
    const tgtValue = targets.includes(target) && source !== target ? target : ''
    const choices = (items) => [
      { value: '', label: t(items.length ? 'prefAliasPick' : 'prefAliasNoModels') },
      ...items.map((m) => ({ value: m, label: m })),
    ]
    const existing = Object.hasOwn(stored, srcValue)
    const canAdd = !!srcValue && !!tgtValue && !existing && srcValue !== tgtValue
    const add = () => {
      if (!canAdd) return
      change('aliases', { ...stored, [srcValue]: tgtValue })
    }
    const remove = (key) => {
      const next = { ...stored }
      delete next[key]
      change('aliases', next)
    }

    const targetOptions = (current) => (targets.includes(current) ? targets : [current, ...targets])
    return h(
      'section',
      { className: 'usi-pref-section', 'data-section': 'match' },
      h('h2', null, t('prefMatchTitle')),
      h('small', null, t('prefMatchIntro')),
      h(
        'div',
        { className: 'pref-checks', role: 'group', 'aria-label': t('prefMatchTitle') },
        h(Check, {
          label: t('prefCommunityAliases'),
          checked: !!prefs.communityAliases,
          title: t('prefCommunityAliasesHint'),
          onChange: (v) => change('communityAliases', v),
        }),
        h(Check, {
          label: t('prefStripPrefix'),
          checked: !!prefs.stripPrefix,
          title: t('prefStripPrefixHint'),
          onChange: (v) => change('stripPrefix', v),
        }),
      ),
      h('small', null, t('prefStripPrefixHint')),
      h('small', null, t('prefAliasNote')),
      h(
        'div',
        { className: 'pref-alias-add' },
        h(Select, {
          label: t('prefAliasSource'),
          value: srcValue,
          options: choices(sources),
          onChange: (v) => {
            setSource(v)
            setTarget('')
          },
        }),
        h(Select, {
          label: t('prefAliasTarget'),
          value: tgtValue,
          options: choices(targets.filter((id) => id !== srcValue)),
          onChange: setTarget,
        }),
        h(
          'button',
          {
            type: 'button',
            className: 'border',
            disabled: !canAdd,
            title: existing ? t('prefAliasExists') : undefined,
            onClick: add,
          },
          t(existing ? 'prefAliasExists' : 'prefAliasAdd'),
        ),
      ),
      entries.length
        ? h(
            'ul',
            { className: 'pref-alias-list', 'aria-label': t('prefAliasesTitle') },
            entries.map(([src, tgt]) =>
              h(
                'li',
                { key: src, className: 'pref-alias-row' },
                h('span', { style: { overflowWrap: 'anywhere' } }, src),
                h('span', { className: 'pref-alias-arrow', 'aria-hidden': true }, '→'),
                h(Select, {
                  label: t('prefAliasTarget'),
                  value: tgt,
                  options: targetOptions(tgt)
                    .filter((m) => m !== src)
                    .map((m) => ({ value: m, label: m })),
                  onChange: (v) => {
                    if (v) change('aliases', { ...stored, [src]: v })
                  },
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'border',
                    onClick: () => remove(src),
                    'aria-label': t('prefAliasRemove') + ' · ' + src,
                  },
                  t('prefAliasRemove'),
                ),
              ),
            ),
          )
        : null,
    )
  }

  function SettingsView({ t, prefs = {}, change, catalog = {} }) {
    const cat = catalog
    return h(
      'div',
      { className: 'usi-pref' },
      h(DisplaySection, { t, prefs, change }),
      h(SidebarSection, { t, prefs, change }),
      h(ExcludedSection, { t, prefs, change, catalog: cat }),
      h(AliasSection, { t, prefs, change, catalog: cat }),
    )
  }
  return SettingsView
}
