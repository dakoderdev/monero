const { test, expect } = require('@playwright/test');

const savedNotebookStore = { database: 'monero-cuadernos', version: 1, store: 'notebooks' };
const savedNotebookKey = 'personal';

function mumsSavedNotebook(month) {
  const entry = (id, day, pesos, category, kind) => ({
    id,
    date: `${month}-${day}`,
    amount: pesos * 100,
    currency: 'ARS',
    category,
    label: '',
    kind,
  });
  return {
    revision: 7,
    book: {
      setup: 'mama',
      entries: [
        entry('guardado-1', '01', 25000, 'part', 'income'),
        entry('guardado-2', '02', 18000, 'os', 'income'),
        entry('guardado-3', '03', 45500, 'sup', 'expense'),
      ],
      bills: [],
      statements: [],
      rows: [],
      rules: {},
    },
    undo: null,
  };
}

function useSavedNotebook(page, action, saved) {
  return page.evaluate(
    ({ store, key, action, saved }) =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open(store.database, store.version);
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const tx = db.transaction(store.store, action === 'save' ? 'readwrite' : 'readonly');
          const request =
            action === 'save'
              ? tx.objectStore(store.store).put(saved, key)
              : tx.objectStore(store.store).get(key);
          tx.oncomplete = () => {
            db.close();
            resolve(request.result);
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { store: savedNotebookStore, key: savedNotebookKey, action, saved },
  );
}

async function expectTheNotebook(page) {
  await expect(page.locator('#inicio')).toBeHidden();
  await expect(page.locator('#cuaderno')).toBeVisible();
  await expect(page.locator('#tabs')).toBeVisible();
}

test('a new visitor sees the onboarding, and what they write down is still there after reloading', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#inicio')).toBeVisible();
  await expect(page.locator('#tabs')).toBeHidden();

  await page.locator('#inicio-saltar').click();
  await expect(page.locator('#inicio-titulo')).toHaveText('Tu cuaderno está listo');
  await page.locator('#inicio-otro').click();
  await expect(page.locator('#anotar')).toBeVisible();

  const amount = page.getByLabel('Importe en pesos');
  await amount.pressSequentially('1500');
  await expect(amount).toHaveValue('1.500');
  await page.getByRole('button', { name: 'Más rubros' }).click();
  await page.locator('#rubro [data-nuevo="otro"]').click();
  await page.locator('#nuevo [type=submit]').click();
  await page.getByLabel('¿Qué fue?').fill('Café');
  await page.getByRole('button', { name: 'Guardar egreso' }).click();
  await expect(page.locator('#hint')).toHaveText('Anotado: Café $1.500');

  await page.locator('#tabs [data-tab="cuaderno"]').click();
  await expect(page.locator('#out')).toHaveText('$1.500');
  await expect(page.locator('#list')).toContainText('Café');

  await page.reload();
  await expectTheNotebook(page);
  await expect(page.locator('#out')).toHaveText('$1.500');
  await expect(page.locator('#list')).toContainText('Café');
});

test("Mum's link starts her notebook with her usual shortcuts", async ({ page }) => {
  await page.goto('/#mama');
  await expect(page.locator('#inicio-titulo')).toHaveText('Tu cuaderno ya está armado');
  await page.getByRole('button', { name: 'Empezar con este cuaderno' }).click();
  await expectTheNotebook(page);

  await page.locator('#tabs [data-tab="anotar"]').click();
  await expect(page.locator('#rubro .rapidos [data-nuevo]')).toHaveText([
    'Paciente',
    'Obra social',
    'Comida y súper',
  ]);
});

test("a notebook saved earlier opens unchanged, from Mum's link and from the plain address", async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#inicio')).toBeVisible();
  const month = (await page.evaluate(() => Calendario.today())).slice(0, 7);
  const saved = mumsSavedNotebook(month);
  await useSavedNotebook(page, 'save', saved);

  for (const address of ['/#mama', '/']) {
    await page.goto('about:blank');
    await page.goto(address);
    await expect(page.locator('#in')).toHaveText('$43.000');
    await expect(page.locator('#out')).toHaveText('$45.500');
    await expectTheNotebook(page);
    await expect(page.locator('#list')).toContainText('Ingresos de consultorio');
    await expect(page.locator('#list')).toContainText('Comida y súper');
  }

  expect(await useSavedNotebook(page, 'read')).toEqual(saved);
});
