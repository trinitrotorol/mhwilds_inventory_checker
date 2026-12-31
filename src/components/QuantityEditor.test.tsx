import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { QuantityEditor } from './QuantityEditor'

describe('QuantityEditor', () => {
  it('returns focus to the input when restoring the latest quantity from another tab', () => {
    const props = { name: '検証護石', onChange: vi.fn(), onAdjust: vi.fn() }
    const { rerender } = render(<QuantityEditor {...props} value={3} revision={1} />)
    const input = screen.getByRole('textbox', { name: '検証護石の所持数' })
    fireEvent.change(input, { target: { value: '2' } })
    rerender(<QuantityEditor {...props} value={5} revision={2} />)
    expect(input).toHaveValue('2')
    const restore = screen.getByRole('button', { name: '検証護石の入力を最新の保存値に戻す' })
    restore.focus()
    fireEvent.click(restore)
    expect(input).toHaveValue('5')
    expect(input).toHaveFocus()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(props.onChange).not.toHaveBeenCalled()
  })

  it('preserves quantities greater than one and rejects invalid drafts', () => {
    const change = vi.fn(() => true)
    const adjust = vi.fn()
    render(<QuantityEditor name="検証護石" value={4} revision={0} onChange={change} onAdjust={adjust} />)
    const input = screen.getByRole('textbox', { name: '検証護石の所持数' })
    expect(input).toHaveValue('4')
    for (const value of ['', '-1', '1.2', '9007199254740992']) {
      fireEvent.change(input, { target: { value } })
      fireEvent.blur(input)
    }
    expect(change).not.toHaveBeenCalled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(input, { target: { value: '8' } })
    fireEvent.blur(input)
    expect(change).toHaveBeenCalledWith(8, 0)
    fireEvent.click(screen.getByRole('button', { name: '検証護石を1個増やす' }))
    expect(adjust).toHaveBeenCalledWith(1)
  })
})
