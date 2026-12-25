// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { Lane } from './Lane'

afterEach(cleanup)

it('changes, saves and reloads a threshold on the simulated pad', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Try the simulator' }))
  const right = await screen.findByLabelText<HTMLInputElement>('Right threshold')
  expect(right.value).toBe('500')
  const save = screen.getByRole('button', { name: 'Save to pad' })

  fireEvent.change(right, { target: { value: '180' } })
  await screen.findByText(/unplugging it will lose them/)
  await user.click(save)
  await screen.findByText('Saved on the pad.')

  await user.click(screen.getByRole('button', { name: 'Disconnect' }))
  await user.click(await screen.findByRole('button', { name: 'Try the simulator' }))
  await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Right threshold').value).toBe('180'))
})

it('undoes unsaved changes', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Try the simulator' }))
  const left = await screen.findByLabelText<HTMLInputElement>('Left threshold')
  fireEvent.change(left, { target: { value: '222' } })
  await user.click(await screen.findByRole('button', { name: 'Undo changes' }))
  await waitFor(() => expect(left.value).toBe('500'))
  await screen.findByText('No changes since connecting.')
})

it('sends a typed threshold once, when it is finished', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<Lane label="Up" angle={0} value={0} peak={0} threshold={500} onChange={onChange} />)
  const box = screen.getByLabelText('Threshold')
  await user.clear(box)
  await user.type(box, '180')
  expect(onChange).not.toHaveBeenCalled()
  await user.keyboard('{Enter}')
  await user.tab()
  expect(onChange.mock.calls).toEqual([[180]])
})

it('lights a lane only above its threshold, like the firmware', () => {
  const lane = (value: number) => <Lane label="Up" angle={0} value={value} peak={0} threshold={500} onChange={() => {}} />
  const { rerender } = render(lane(500))
  expect(screen.getByRole('region', { name: 'Up' }).className).toBe('lane')
  rerender(lane(501))
  expect(screen.getByRole('region', { name: 'Up' }).className).toBe('lane pressed')
})
