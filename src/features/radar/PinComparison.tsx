import { useState } from 'react'
import { FileText, LocateFixed, RotateCcw } from 'lucide-react'
import { analyzePoint, pinRadius } from './engine'
import { evaluate, scoreFormat, type CategoryId, type Point, type Zone } from './model'
import { osmDate, overtureRelease } from './sources'
import { AttractionList, ZoneMetrics } from './ZoneDetails'

export type PinIndex = 0 | 1
type CompareSection = 'summary' | 'pinA' | 'pinB'

interface Props {
  pins: [Point | null, Point | null]
  active: PinIndex
  category: CategoryId
  pinError?: string
  onActivate: (index: PinIndex) => void
  onClear: () => void
  onReport: (zone: Zone) => void
}

const names = ['Ubicación A', 'Ubicación B']
const sectionIndex: Record<CompareSection, string> = {
  summary: '0',
  pinA: '1',
  pinB: '2',
}

export function PinComparison({ pins, active, category, pinError, onActivate, onClear, onReport }: Props) {
  const [section, setSection] = useState<CompareSection>('summary')
  const [rents, setRents] = useState<[string, string]>(['', ''])

  const analyzed = pins.map((pin, index) => (pin ? analyzePoint(pin, names[index]) : null))
  const evals = analyzed.map((zone) => (zone ? evaluate(zone, category) : null))

  const scoreA = evals[0]?.score ?? null
  const scoreB = evals[1]?.score ?? null
  const winnerIndex =
    scoreA !== null && scoreB !== null && scoreA !== scoreB ? (scoreA > scoreB ? 0 : 1) : -1

  const updateRent = (index: PinIndex, value: string) => {
    setRents((previous) => (index === 0 ? [value, previous[1]] : [previous[0], value]))
  }

  const renderSinglePin = (index: PinIndex) => {
    const pin = pins[index]
    const zone = analyzed[index]
    const name = names[index]

    if (!pin || !zone) {
      return (
        <div className="motion-panel-swap rounded-2xl border border-dashed border-[var(--hairline-strong)] bg-[rgba(255,255,255,0.45)] p-4 text-sm text-[var(--ink-secondary)]">
          <p className="font-medium text-[var(--ink)]">{name} pendiente</p>
          <p className="mt-1">
            Activa <strong>{name}</strong> arriba y toca un punto en el mapa dentro del cantón.
          </p>
        </div>
      )
    }

    return (
      <div key={`pin-${index}`} className="motion-panel-swap">
        <p className="mb-2.5 text-[0.72rem] tabular-nums text-[var(--ink-tertiary)]">
          Coordenadas: {pin.map((coordinate) => coordinate.toFixed(5)).join(', ')}
        </p>
        <ZoneMetrics zone={zone} category={category} />
        <button type="button" className="tool-button mt-3" onClick={() => onReport(zone)}>
          <FileText size={16} aria-hidden="true" /> Ver informe
        </button>

        <label htmlFor={`rent-${index}`} className="label mt-4 block">
          Arriendo mensual (USD)
        </label>
        <input
          id={`rent-${index}`}
          className="control-input mt-1.5"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          placeholder="Opcional"
          value={rents[index]}
          onChange={(event) => updateRent(index, event.target.value)}
        />

        <AttractionList places={zone.attractors} />
      </div>
    )
  }

  return (
    <section className="flex flex-col gap-3.5" aria-labelledby="compare-title">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="label">Radio de {pinRadius} m</p>
          <h2 id="compare-title" className="zone-title mt-0.5">
            Comparar puntos
          </h2>
        </div>
        {pins.some(Boolean) && (
          <button type="button" className="compare-clear-btn motion-pressable" onClick={onClear}>
            <RotateCcw size={12} aria-hidden="true" />
            Limpiar
          </button>
        )}
      </div>

      {/* Pin-Arming Controls: Tap to select which pin gets placed next on the map */}
      <div>
        <p className="mb-1.5 text-[0.76rem] text-[var(--ink-secondary)]" role="status">
          Toca el mapa para fijar{' '}
          <strong className="font-semibold text-[var(--ink)]">
            {active === 0 ? 'Ubicación A' : 'Ubicación B'}
          </strong>
          .
        </p>
        <div className="flex gap-2">
          {([0, 1] as const).map((index) => (
            <button
              key={names[index]}
              type="button"
              className="pin-arm-btn motion-pressable"
              data-pin={index}
              aria-pressed={active === index}
              onClick={() => onActivate(index)}
            >
              <LocateFixed size={14} aria-hidden="true" />
              <span>{index === 0 ? 'Marcar A' : 'Marcar B'}</span>
            </button>
          ))}
        </div>
        {pinError && (
          <p className="mt-2 text-xs font-semibold text-[var(--level-low)]" role="alert">
            {pinError}
          </p>
        )}
      </div>

      {/* Sectioned Switcher inside Comparison Aside */}
      <div
        className="sub-segmented"
        role="tablist"
        aria-label="Vistas de comparación"
        data-count="3"
        data-active={sectionIndex[section]}
      >
        <span className="sub-segmented-thumb motion-segmented-thumb" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          aria-selected={section === 'summary'}
          onClick={() => setSection('summary')}
        >
          A vs B
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'pinA'}
          onClick={() => {
            setSection('pinA')
            onActivate(0)
          }}
        >
          Punto A
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={section === 'pinB'}
          onClick={() => {
            setSection('pinB')
            onActivate(1)
          }}
        >
          Punto B
        </button>
      </div>

      <div aria-live="polite">
        {section === 'summary' && (
          <div key="summary" className="motion-panel-swap grid gap-2.5">
            {([0, 1] as const).map((index) => {
              const zone = analyzed[index]
              const evaluation = evals[index]
              const isWinner = winnerIndex === index

              return (
                <article
                  key={names[index]}
                  className="compare-mini-card"
                  data-winner={isWinner}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[0.83rem] font-semibold text-[var(--ink)]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: index === 0 ? 'var(--pin-a)' : 'var(--pin-b)' }}
                        aria-hidden="true"
                      />
                      {names[index]}
                    </span>
                    {evaluation ? (
                      <span className="score-badge" data-level={evaluation.level.id}>
                        {isWinner ? 'Mejor índice' : evaluation.level.label}
                      </span>
                    ) : (
                      <span className="text-[0.72rem] text-[var(--ink-tertiary)]">Sin marcar</span>
                    )}
                  </div>

                  {zone && evaluation ? (
                    <div className="mt-2.5 flex items-end justify-between gap-3">
                      <div>
                        <p className="font-display text-3xl font-bold tabular-nums tracking-tight text-[var(--ink)]">
                          {evaluation.score === null ? '—' : scoreFormat.format(evaluation.score)}
                        </p>
                        <p className="mt-0.5 text-[0.72rem] text-[var(--ink-secondary)]">
                          Demanda {zone.attractors.length ? evaluation.demand : '—'} ·{' '}
                          {evaluation.competitors ?? '—'} comp.
                          {rents[index] && ` · $${rents[index]}/mes`}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="compare-clear-btn motion-pressable"
                        onClick={() => setSection(index === 0 ? 'pinA' : 'pinB')}
                      >
                        Ver ficha
                      </button>
                    </div>
                  ) : (
                    <p className="muted mt-2 text-xs">
                      Toca el mapa para evaluar un radio de {pinRadius} m.
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        )}

        {section === 'pinA' && renderSinglePin(0)}
        {section === 'pinB' && renderSinglePin(1)}
      </div>

      <p className="muted text-[0.72rem]">
        Catálogo comercial de OpenStreetMap ({osmDate || 'sin fecha'}) y Overture Maps ({overtureRelease}).
      </p>
    </section>
  )
}
