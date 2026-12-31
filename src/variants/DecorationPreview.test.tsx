import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { App } from '../App'

const initialUrl = location.href
// Inline labels in jsdom have no separator, whereas browser flex items do.
const button = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^${name.replaceAll(' ', '\\s*')}$`) })
const selectedVariant = () => document.querySelector('[data-variant][aria-pressed="true"]')
const field = (name: string) => screen.getByRole('textbox', { name: `${name}の所持数` })

async function preview(key: string) {
  history.replaceState(null, '', `?other=1&__variant=${key}#inventory`)
  render(<App />)
  await screen.findByRole('heading', { name: '装飾品の所持数' }, { timeout: 4000 })
}

afterEach(() => {
  history.replaceState(null, '', initialUrl)
})

describe('development decoration comparison', () => {
  it('syncs both pickers with the URL and leaves typing and modified shortcuts alone', async () => {
    await preview('unknown')
    const picker = screen.getByRole('combobox', { name: '入力案' })
    expect(selectedVariant()).toHaveTextContent('一覧表')
    expect(location.search).toBe('?other=1&__variant=table')
    fireEvent.keyDown(field('翠風珠'), { key: 'ArrowRight' })
    fireEvent.keyDown(picker, { key: 'ArrowUp' })
    fireEvent.keyDown(window, { key: 'ArrowLeft', ctrlKey: true })
    expect(picker).toHaveValue('table')

    fireEvent.keyDown(window, { key: 'ArrowUp' })
    expect(picker).toHaveValue('sequence')
    expect(location.hash).toBe('#inventory')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.change(picker, { target: { value: 'thumb' } })
    expect(location.search).toBe('?other=1&__variant=thumb')
    expect(selectedVariant()).toHaveTextContent('片手操作リスト')

    const page = picker.closest('.variant-page')
    fireEvent.keyDown(window, { key: 'h' })
    expect(page).toHaveAttribute('data-hide-picker', 'true')
    fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'h' })
    expect(page).toHaveAttribute('data-hide-picker', 'true')
    fireEvent.keyDown(window, { key: 'h' })
    expect(page).toHaveAttribute('data-hide-picker', 'false')

    history.replaceState(null, '', '?__variant=table')
    fireEvent(window, new PopStateEvent('popstate'))
    expect(picker).toHaveValue('table')
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('keeps zero distinct from an empty field and shares edits, undo and search', async () => {
    await preview('table')
    const progress = screen.getByRole('progressbar')
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: '星明かり' } })
    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(field('星凪珠')).toHaveValue('')
    fireEvent.change(field('星凪珠'), { target: { value: '０' } })
    fireEvent.blur(field('星凪珠'))
    expect(progress).toHaveAttribute('value', '9')
    expect(button('未所持 1')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'thumb' } })
    expect(search).toHaveValue('星明かり')
    expect(field('星凪珠')).toHaveValue('0')
    expect(button('星凪珠を1個減らす')).toBeDisabled()
    fireEvent.click(button('星凪珠を1個増やす'))
    expect(field('星凪珠')).toHaveValue('1')
    fireEvent.click(button('元に戻す'))
    expect(field('星凪珠')).toHaveValue('0')
    fireEvent.click(button('元に戻す'))
    expect(progress).toHaveAttribute('value', '8')
    expect(field('星凪珠')).toHaveValue('')
    fireEvent.click(button('星凪珠を0個にする'))
    fireEvent.click(button('未確認 0'))
    fireEvent.click(button('すべて表示'))
    expect(screen.getAllByRole('textbox')).toHaveLength(12)
  })

  it('rejects invalid numbers and lets the user recover or clear a confirmed count', async () => {
    await preview('table')
    const edit = field('翠風珠')
    for (const value of ['-1', '3.5', '1000']) {
      fireEvent.change(edit, { target: { value } })
      fireEvent.blur(edit)
      expect(screen.getByRole('alert')).toHaveTextContent('0〜999')
      expect(button('元に戻す')).toBeDisabled()
    }
    fireEvent.keyDown(edit, { key: 'Escape' })
    expect(edit).toHaveValue('3')
    fireEvent.change(edit, { target: { value: '' } })
    fireEvent.blur(edit)
    expect(button('未確認 5')).toBeInTheDocument()
  })

  it('advances one item at a time, supports multi-digit entry and stops at the end', async () => {
    await preview('sequence')
    fireEvent.click(button('4個で確定'))
    expect(button('01 翠風珠 4個')).toBeInTheDocument()
    fireEvent.change(field('星凪珠'), { target: { value: '２５' } })
    fireEvent.click(button('確定して次へ'))
    expect(field('灯火珠')).toHaveFocus()
    expect(button('02 星凪珠 25個')).toBeInTheDocument()
    fireEvent.click(button('元に戻す'))
    expect(field('星凪珠')).toHaveValue('')
    fireEvent.click(button('スキップ'))
    expect(field('灯火珠')).toBeInTheDocument()
    fireEvent.click(button('前へ'))
    expect(field('星凪珠')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '紅霞珠' } })
    fireEvent.click(button('0個で確定'))
    fireEvent.click(button('先頭から見直す'))
    expect(button('01 紅霞珠 0個')).toHaveAttribute('aria-current', 'step')
  })
})
