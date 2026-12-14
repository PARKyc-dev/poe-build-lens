import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { VersionComparison } from './VersionComparison'
import type { BrowserInspectResult } from '../pob/browserPob'

afterEach(cleanup)

it('shows the source patch, separate level-matched differences, and unavailable counts', () => {
  const result = {
    originalVersion: '3_28', latestVersion: '3_29',
    equipment: [{ name: 'Rare', comparison: { status: 'UNKNOWN', before: [], after: [] } }],
    jewels: [],
    buildFacts: { skills: [{ name: 'Frostblink', enabled: true, level: 20, quality: 20, supports: [],
      comparison: { status: 'CHANGED', before: ['Old effect'], after: ['New effect'] } }] },
  } as unknown as BrowserInspectResult
  render(<VersionComparison result={result} />)
  expect(screen.getByText(/3.28.*3.29/)).toBeInTheDocument()
  expect(screen.getByText(/확인 불가 1/)).toBeInTheDocument()
  expect(screen.getByText('Old effect')).toBeInTheDocument()
  expect(screen.getByText('New effect')).toBeInTheDocument()
})
