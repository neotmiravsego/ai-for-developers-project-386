import { expect, test } from '@playwright/test'
import { loadFixture } from '../fixtures.js'

test.describe('owner meeting type creation', () => {
  test.beforeEach(() => {
    loadFixture('empty')
  })

  test('creates a type visible in owner and guest catalogs', async ({
    page,
  }) => {
    await page.goto('/owner')

    await expect(page.getByText('Типов встреч пока нет.')).toBeVisible()

    await page.getByLabel('Идентификатор').fill('intro')
    await page.getByLabel('Название').fill('Знакомство')
    await page.getByLabel('Описание').fill('Короткий звонок')
    await page.getByLabel('Длительность, минут').fill('30')
    await page.getByRole('button', { name: 'Создать тип встречи' }).click()

    await expect(page.getByText('Тип встречи создан')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Знакомство' }),
    ).toBeVisible()
    await expect(page.getByText('Короткий звонок')).toBeVisible()
    await expect(page.getByText('30 минут')).toBeVisible()
    await expect(page.getByLabel('Идентификатор')).toHaveValue('')

    await page.goto('/book')
    await expect(
      page.getByRole('heading', { name: 'Знакомство' }),
    ).toBeVisible()
    await expect(page.getByText('Короткий звонок')).toBeVisible()
    await expect(page.getByText('30 минут')).toBeVisible()
  })

  test('describes the allowed duration range before submission', async ({
    page,
  }) => {
    await page.goto('/owner')

    const duration = page.getByLabel('Длительность, минут')
    await expect(
      page.getByText('От 15 до 480 минут с шагом 15 минут.'),
    ).toBeVisible()
    await expect(duration).toHaveAccessibleDescription(
      'От 15 до 480 минут с шагом 15 минут.',
    )
  })

  test('accepts padded text at the Unicode code-point limits', async ({
    page,
  }) => {
    const name = '😀'.repeat(80)
    const description = '🚀'.repeat(500)
    await page.goto('/owner')
    await page.getByLabel('Идентификатор').fill('unicode')
    await page.getByLabel('Название').fill(` ${name} `)
    await page.getByLabel('Описание').fill(` ${description} `)
    await page.getByRole('button', { name: 'Создать тип встречи' }).click()
    await expect(page.getByText('Тип встречи создан')).toBeVisible()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByText(description, { exact: true })).toBeVisible()
  })
})

test.describe('owner meeting type conflict', () => {
  test.beforeEach(() => {
    loadFixture('catalog')
  })

  test('reports a duplicate id and keeps entered values', async ({ page }) => {
    await page.goto('/owner')
    await expect(
      page.getByRole('heading', { name: 'Знакомство' }),
    ).toBeVisible()

    await page.getByLabel('Идентификатор').fill('intro')
    await page.getByLabel('Название').fill('Другое знакомство')
    await page.getByLabel('Длительность, минут').fill('45')
    await page.getByRole('button', { name: 'Создать тип встречи' }).click()

    await expect(
      page.getByText('Тип встречи с таким идентификатором уже существует.'),
    ).toBeVisible()
    await expect(
      page.getByText('Используйте другой идентификатор.'),
    ).toBeVisible()
    await expect(page.getByLabel('Идентификатор')).toHaveValue('intro')
    await expect(page.getByLabel('Название')).toHaveValue('Другое знакомство')
    await expect(page.getByLabel('Длительность, минут')).toHaveValue('45')
  })
})
