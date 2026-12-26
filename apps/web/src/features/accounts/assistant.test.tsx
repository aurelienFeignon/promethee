// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { assistantNoticeVersion } from '@promethee/api-client'
import {
  apiError,
  learner,
  mockApi,
  parent,
  renderWithProviders,
} from '../../test/render'
import { FamilyPage } from './FamilyPage'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const at = '2026-12-25T10:00:00.000Z'
const keyId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f101'
const otherKeyId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f102'
const conversationId = '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f201'
const credential = (id: string, label: string) => ({
  id,
  provider: 'ANTHROPIC',
  label,
  createdAt: at,
  verifiedAt: at,
})
const child = {
  id: learner.id,
  displayName: 'Louve',
  username: 'louve',
  age: 11,
  autonomyAllowed: true,
  guardians: [{ id: parent.id, displayName: 'Papa' }],
  privileges: [],
  blocks: [],
}
const granted = {
  mode: 'AUTONOMOUS',
  tier: 1,
  reads: [],
  grantedBy: 'Papa',
  mine: true,
  credentialId: keyId,
  noticeVersion: assistantNoticeVersion,
  noticeCurrent: true,
  consentAt: at,
  childAssentAt: null,
}
const emptyJournal = { body: { entries: [], hasMore: false } }

/** The family page of Papa, with `children` and its assistant routes. */
function familyApi({
  children = [child] as unknown[],
  credentials = [credential(keyId, 'Atelier maison')] as unknown[],
  aiAvailable = true,
  conversations = [] as unknown[],
  parentCode = { set: false, setAt: null } as unknown,
  routes = {},
}: {
  children?: unknown[]
  credentials?: unknown[]
  aiAvailable?: boolean
  conversations?: unknown[]
  parentCode?: unknown
  routes?: Parameters<typeof mockApi>[0]
} = {}) {
  const ids = children.map((each) => (each as { id: string }).id)
  return mockApi({
    'GET /children': { body: children },
    'GET /info': { body: { name: 'Prométhée', apiVersion: 1, aiAvailable } },
    'GET /provider-credentials': { body: credentials },
    'GET /me/parent-code': { body: parentCode },
    ...Object.fromEntries(
      ids.flatMap((id) => [
        [`GET /children/${id}/journal`, emptyJournal],
        [`GET /children/${id}/print-launches`, emptyJournal],
        [`GET /children/${id}/devices`, { body: [] }],
        [`GET /children/${id}/agent/conversations`, { body: conversations }],
      ]),
    ),
    ...routes,
  })
}

describe('the assistant of a child', () => {
  // A long journey: the default 5 s is short on a loaded machine.
  it(
    'opens it with a key, a mode, a tier and the consent, after the password',
    { timeout: 15_000 },
    async () => {
      let confirmed = false
      const { calls } = familyApi({
        credentials: [
          credential(keyId, 'Atelier maison'),
          credential(otherKeyId, 'Cuisine'),
        ],
        routes: {
          'POST /auth/reconfirm': () => {
            confirmed = true
            return { body: { until: at } }
          },
          [`PUT /children/${child.id}/assistant`]: () =>
            confirmed
              ? {
                  body: {
                    ...child,
                    assistant: { ...granted, credentialId: otherKeyId },
                  },
                }
              : apiError('REAUTH_REQUIRED', 403),
        },
      })
      await renderWithProviders(<FamilyPage userId={parent.id} />)
      const card = await screen.findByRole('region', { name: 'Louve' })
      const form = await within(card).findByRole('form', {
        name: 'Ouvrir l’assistant',
      })
      expect(
        within(form).getByRole('radio', { name: 'Avec un adulte' }),
      ).toHaveProperty('checked', true)
      expect(
        within(form).getByText(
          'Chaque séance commence quand tu tapes ton code parent sur son appareil.',
        ),
      ).toBeTruthy()
      expect(
        within(form).getByRole('radio', {
          name: 'Palier 1 · Discuter avec l’assistant',
        }),
      ).toHaveProperty('checked', true)
      expect(
        within(form).getByRole('radio', {
          name: 'Palier 3 · Vérifier un montage électronique (bientôt)',
        }),
      ).toHaveProperty('disabled', true)
      expect(within(form).getByText(/part chez Anthropic/)).toBeTruthy()
      await userEvent.selectOptions(
        within(form).getByLabelText('Clé'),
        'Cuisine',
      )
      await userEvent.click(within(form).getByRole('radio', { name: 'Seul' }))
      expect(
        within(form).getByText(/Ton enfant parlera à l’assistant sans toi/),
      ).toBeTruthy()
      await userEvent.click(
        within(form).getByRole('radio', {
          name: 'Palier 2 · Lire les leçons, l’inventaire et les projets',
        }),
      )
      const open = within(form).getByRole('button', {
        name: 'Ouvrir l’assistant',
      })
      expect(open).toHaveProperty('disabled', true)
      await userEvent.click(
        within(form).getByRole('checkbox', {
          name: 'J’ai lu ce texte et je donne mon accord pour mon enfant',
        }),
      )
      await userEvent.click(open)
      // A cancelled password opens nothing.
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: 'Annuler',
        }),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
        timeout: 5000,
      })
      await userEvent.click(open)

      const dialog = await screen.findByRole('dialog')
      expect(
        within(dialog).getByText(/Ouvrir l’assistant demande/),
      ).toBeTruthy()
      await userEvent.type(
        within(dialog).getByLabelText(/Mot de passe/),
        'secret',
      )
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Confirmer' }),
      )
      expect(
        await within(card).findByText('L’assistant est ouvert pour Louve.'),
      ).toBeTruthy()
      const grants = calls.filter(({ path }) => path.endsWith('/assistant'))
      expect(grants).toHaveLength(3)
      expect(grants[2]!.body).toEqual({
        credentialId: otherKeyId,
        mode: 'AUTONOMOUS',
        tier: 2,
        plan: null,
        stl: false,
        print: false,
        circuit: false,
        noticeVersion: assistantNoticeVersion,
        consent: true,
      })
      expect(within(card).getByText('Mode : Seul')).toBeTruthy()
      expect(within(card).getByText('Clé : ta clé')).toBeTruthy()
      expect(
        within(card).getByText(
          'Accord de Louve : en attente. Il le donne en ouvrant l’assistant.',
        ),
      ).toBeTruthy()
    },
  )

  it('sums up the grant of the other parent, edits it and closes it', async () => {
    const other = {
      ...child,
      assistant: {
        ...granted,
        mode: 'WITH_ADULT',
        tier: 2,
        mine: false,
        grantedBy: 'Maman',
        credentialId: otherKeyId,
        noticeCurrent: false,
        childAssentAt: at,
      },
    }
    const { calls } = familyApi({
      children: [other],
      routes: {
        [`PATCH /children/${child.id}/privileges`]: { body: child },
        [`PUT /children/${child.id}/assistant`]: apiError(
          'NOTICE_OUTDATED',
          409,
        ),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(await within(card).findByText('Mode : Avec un adulte')).toBeTruthy()
    expect(
      within(card).getByText(
        'Palier 2 · Lire les leçons, l’inventaire et les projets',
      ),
    ).toBeTruthy()
    expect(within(card).getByText('Clé : clé de Maman')).toBeTruthy()
    expect(within(card).getByText(/^Accord du parent : le /)).toBeTruthy()
    expect(within(card).getByText(/^Accord de Louve : le /)).toBeTruthy()
    expect(
      within(card).getByText(/Le texte d’information a changé depuis/),
    ).toBeTruthy()

    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(
      within(form).getByRole('radio', { name: 'Avec un adulte' }),
    ).toHaveProperty('checked', true)
    expect(
      within(form).getByRole('radio', {
        name: 'Palier 2 · Lire les leçons, l’inventaire et les projets',
      }),
    ).toHaveProperty('checked', true)
    // The other parent's key is not the viewer's: its own is proposed.
    expect(
      (within(form).getByLabelText('Clé') as HTMLSelectElement).value,
    ).toBe(keyId)
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    expect(
      await within(form).findByText(
        /Le texte d’information a changé. Recharge/,
      ),
    ).toBeTruthy()
    await userEvent.click(within(form).getByRole('button', { name: 'Annuler' }))
    await userEvent.click(
      within(card).getByRole('button', { name: 'Fermer l’assistant' }),
    )
    expect(
      await within(card).findByRole('form', { name: 'Ouvrir l’assistant' }),
    ).toBeTruthy()
    expect(calls.find(({ method }) => method === 'PATCH')?.body).toEqual({
      revoke: ['ai.chat'],
    })
  })

  it('tells a deleted key and a failed closing', async () => {
    familyApi({
      children: [{ ...child, assistant: { ...granted, credentialId: null } }],
      routes: {
        [`PATCH /children/${child.id}/privileges`]: apiError('FORBIDDEN', 403),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText(
        'Clé : supprimée, l’assistant ne répond plus',
      ),
    ).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Fermer l’assistant' }),
    )
    expect(await within(card).findByText('Cet accès est refusé.')).toBeTruthy()
  })

  it('waits for a key, a birth month and the removal of a block', async () => {
    const noBirth = {
      ...child,
      id: conversationId,
      displayName: 'Ours',
      age: null,
      autonomyAllowed: false,
    }
    familyApi({ credentials: [], children: [child, noBirth] })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText(/Ajoute d’abord une clé de fournisseur/),
    ).toBeTruthy()
    expect(
      within(card)
        .getByRole('link', { name: 'Ajouter une clé' })
        .getAttribute('href'),
    ).toBe('/account/assistant')
    const ours = screen.getByRole('region', { name: 'Ours' })
    expect(
      await within(ours).findByText(
        /Indique d’abord le mois et l’année de naissance de Ours/,
      ),
    ).toBeTruthy()
  })

  it('shows the blocks on the assistant and lifts its own', async () => {
    const block = (mine: boolean) => ({
      code: 'ai.chat',
      by: 'Maman',
      mine,
      at,
    })
    const mine = { ...child, blocks: [block(true)] }
    const theirs = {
      ...child,
      id: conversationId,
      displayName: 'Ours',
      blocks: [block(false)],
    }
    const { calls } = familyApi({
      children: [mine, theirs],
      routes: {
        [`DELETE /children/${child.id}/privileges/ai.chat/block`]: {
          body: child,
        },
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const ours = await screen.findByRole('region', { name: 'Ours' })
    expect(
      await within(ours).findByText(/Maman a retiré ce droit/),
    ).toBeTruthy()
    const card = screen.getByRole('region', { name: 'Louve' })
    await userEvent.click(
      await within(card).findByRole('button', { name: 'Lever mon retrait' }),
    )
    expect(
      await within(card).findByRole('form', { name: 'Ouvrir l’assistant' }),
    ).toBeTruthy()
    expect(calls.some(({ method }) => method === 'DELETE')).toBe(true)
  })

  it('opens the plans over tier 2, « Je fais seul » from 9 only', async () => {
    const planned = {
      ...child,
      assistant: { ...granted, tier: 2, plan: { selfApply: true } },
    }
    const { calls } = familyApi({
      children: [planned],
      routes: {
        [`PUT /children/${child.id}/assistant`]: () =>
          apiError('NOTICE_OUTDATED', 409),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText(
        'Plans de projet : ouverts, étapes « Je fais seul » ajoutées par l’enfant',
      ),
    ).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    const plan = within(form).getByRole('checkbox', {
      name: 'Palier 4 · Proposer des plans de projet',
    })
    expect(plan).toHaveProperty('checked', true)
    const alone = within(form).getByRole('checkbox', {
      name: /Il peut ajouter seul les étapes/,
    })
    expect(alone).toHaveProperty('checked', true)
    await userEvent.click(alone)
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'PUT')?.body).toMatchObject({
        tier: 2,
        plan: { selfApply: false },
      }),
    )
    // Unticked, then ticked again: the plans stay open.
    await userEvent.click(plan)
    expect(plan).toHaveProperty('checked', false)
    expect(
      within(form).queryByRole('checkbox', {
        name: /Il peut ajouter seul les étapes/,
      }),
    ).toBeNull()
    await userEvent.click(plan)
    expect(plan).toHaveProperty('checked', true)
    // Back to tier 1, the plans close with it.
    await userEvent.click(
      within(form).getByRole('radio', { name: /^Palier 1/ }),
    )
    expect(plan).toHaveProperty('checked', false)
    expect(plan).toHaveProperty('disabled', true)
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    await waitFor(() =>
      expect(
        calls.filter(({ method }) => method === 'PUT').at(-1)?.body,
      ).toMatchObject({ tier: 1, plan: null }),
    )
  })

  it('opens the templates of tier 5 over tier 2 only', async () => {
    const templated = {
      ...child,
      privileges: [
        {
          code: 'library.upload' as const,
          mode: 'AUTONOMOUS' as const,
          grantedAt: '2026-12-01T10:00:00.000Z',
          grantedBy: 'Maman',
        },
      ],
      assistant: { ...granted, tier: 2, plan: null, stl: true },
    }
    const { calls } = familyApi({
      children: [templated],
      routes: {
        [`PUT /children/${child.id}/assistant`]: () =>
          apiError('NOTICE_OUTDATED', 409),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(await within(card).findByText('Gabarits 3D : ouverts')).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    const stl = within(form).getByRole('checkbox', {
      name: 'Palier 5 · Proposer des réglages de gabarit 3D',
    })
    expect(stl).toHaveProperty('checked', true)
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'PUT')?.body).toMatchObject({
        tier: 2,
        stl: true,
      }),
    )
    await userEvent.click(stl)
    expect(stl).toHaveProperty('checked', false)
    await userEvent.click(stl)
    // Back to tier 1, the templates close with it.
    await userEvent.click(
      within(form).getByRole('radio', { name: /^Palier 1/ }),
    )
    expect(stl).toHaveProperty('checked', false)
    expect(stl).toHaveProperty('disabled', true)
  })

  it('keeps the templates closed, and says why, without the upload', async () => {
    familyApi({
      children: [{ ...child, assistant: { ...granted, tier: 2, plan: null } }],
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    const stl = within(form).getByRole('checkbox', {
      name: 'Palier 5 · Proposer des réglages de gabarit 3D',
    })
    expect(stl).toHaveProperty('disabled', true)
    expect(
      within(form).getByText(
        /n’a pas le droit de déposer dans la bibliothèque/,
      ),
    ).toBeTruthy()
  })

  it('opens the print slip of tier 5 with the library, and says why not without it', async () => {
    const reader = {
      ...child,
      privileges: [
        {
          code: 'library.read' as const,
          mode: 'AUTONOMOUS' as const,
          grantedAt: '2026-12-01T10:00:00.000Z',
          grantedBy: 'Maman',
        },
      ],
      assistant: { ...granted, tier: 2, plan: null, print: true },
    }
    const { calls } = familyApi({
      children: [reader],
      routes: {
        [`PUT /children/${child.id}/assistant`]: () =>
          apiError('NOTICE_OUTDATED', 409),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText('Bon d’impression : ouvert'),
    ).toBeTruthy()
    expect(
      await within(card).findByText('Aucune impression notée pour l’instant.'),
    ).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    const print = within(form).getByRole('checkbox', {
      name: 'Palier 5 · Préparer le bon d’impression',
    })
    expect(print).toHaveProperty('checked', true)
    expect(within(form).getByText(/toi seul lances l’impression/)).toBeTruthy()
    await userEvent.click(print)
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'PUT')?.body).toMatchObject({
        tier: 2,
        print: false,
        circuit: false,
      }),
    )
    cleanup()
    familyApi({
      children: [{ ...child, assistant: { ...granted, tier: 2, plan: null } }],
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const other = await screen.findByRole('region', { name: 'Louve' })
    await userEvent.click(
      within(other).getByRole('button', { name: 'Modifier' }),
    )
    const closed = await within(other).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(
      within(closed).getByRole('checkbox', {
        name: 'Palier 5 · Préparer le bon d’impression',
      }),
    ).toHaveProperty('disabled', true)
    expect(
      within(closed).getByText(/n’a pas le droit de lire la bibliothèque/),
    ).toBeTruthy()
  })

  it('opens the check of a diagram of tier 5 with the inventory, and says why not without it', async () => {
    const reader = {
      ...child,
      privileges: [
        {
          code: 'inventory.read' as const,
          mode: 'AUTONOMOUS' as const,
          grantedAt: '2026-12-01T10:00:00.000Z',
          grantedBy: 'Maman',
        },
      ],
      assistant: { ...granted, tier: 2, plan: null, circuit: true },
    }
    const { calls } = familyApi({
      children: [reader],
      routes: {
        [`PUT /children/${child.id}/assistant`]: () =>
          apiError('NOTICE_OUTDATED', 409),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText('Vérification de schéma : ouverte'),
    ).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    const circuit = within(form).getByRole('checkbox', {
      name: 'Palier 5 · Vérifier un schéma électronique',
    })
    expect(circuit).toHaveProperty('checked', true)
    expect(
      within(form).getByText(
        /Il ne garantit jamais un montage : l’outil vérifie le schéma, pas le montage\..*« Orienter une LED en simulation », « Faire marcher la carte sur piles » et « Les règles de sécurité électrique »/,
      ),
    ).toBeTruthy()
    await userEvent.click(circuit)
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'PUT')?.body).toMatchObject({
        tier: 2,
        circuit: false,
      }),
    )
    cleanup()
    familyApi({
      children: [{ ...child, assistant: { ...granted, tier: 2, plan: null } }],
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const other = await screen.findByRole('region', { name: 'Louve' })
    await userEvent.click(
      within(other).getByRole('button', { name: 'Modifier' }),
    )
    const closed = await within(other).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(
      within(closed).getByRole('checkbox', {
        name: 'Palier 5 · Vérifier un schéma électronique',
      }),
    ).toHaveProperty('disabled', true)
    expect(
      within(closed).getByText(/n’a pas le droit de lire l’inventaire/),
    ).toBeTruthy()
  })

  it('keeps « Je fais seul » closed before 9', async () => {
    const young = {
      ...child,
      age: 8,
      autonomyAllowed: false,
      assistant: {
        ...granted,
        mode: 'WITH_ADULT',
        tier: 2,
        plan: { selfApply: false },
      },
    }
    familyApi({ children: [young] })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    expect(
      await within(card).findByText('Plans de projet : ouverts'),
    ).toBeTruthy()
    await userEvent.click(
      within(card).getByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(
      within(form).getByRole('checkbox', {
        name: /Il peut ajouter seul les étapes/,
      }),
    ).toHaveProperty('disabled', true)
    expect(
      within(form).getByText('Avant 9 ans, chaque étape s’ajoute avec toi.'),
    ).toBeTruthy()
  })

  it('opens the assistant before 9 with an adult only', async () => {
    const young = {
      ...child,
      age: 8,
      autonomyAllowed: false,
      // Stored before the rule: it is not offered again.
      assistant: granted,
    }
    const { calls } = familyApi({
      children: [young],
      routes: {
        [`PUT /children/${child.id}/assistant`]: () =>
          apiError('AUTONOMY_AGE', 409),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    await userEvent.click(
      await within(card).findByRole('button', { name: 'Modifier' }),
    )
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(
      within(form).getByRole('radio', { name: 'Avec un adulte' }),
    ).toHaveProperty('checked', true)
    expect(within(form).getByRole('radio', { name: 'Seul' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(
      within(form).getByText(
        'Avant 9 ans, l’assistant s’ouvre seulement avec un adulte.',
      ),
    ).toBeTruthy()
    // The API refuses it all the same: its refusal is told.
    await userEvent.click(
      within(form).getByRole('checkbox', { name: /je donne mon accord/ }),
    )
    await userEvent.click(
      within(form).getByRole('button', { name: 'Enregistrer' }),
    )
    expect(
      await within(form).findAllByText(
        'Avant 9 ans, l’assistant s’ouvre seulement avec un adulte.',
      ),
    ).toHaveLength(2)
    expect(calls.find(({ method }) => method === 'PUT')?.body).toMatchObject({
      mode: 'WITH_ADULT',
    })
  })

  it('offers both modes from 9', async () => {
    familyApi({ children: [{ ...child, age: 9 }] })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(within(form).getByRole('radio', { name: 'Seul' })).toHaveProperty(
      'disabled',
      false,
    )
    expect(within(form).queryByText(/Avant 9 ans/)).toBeNull()
  })

  it('keeps « Seul » closed in the month of the ninth birthday, as the API does', async () => {
    // 9 by its years, not yet by the API's count from the next month.
    familyApi({ children: [{ ...child, age: 9, autonomyAllowed: false }] })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    const form = await within(card).findByRole('form', {
      name: 'Ouvrir l’assistant',
    })
    expect(within(form).getByRole('radio', { name: 'Seul' })).toHaveProperty(
      'disabled',
      true,
    )
    expect(
      within(form).getByRole('radio', { name: 'Avec un adulte' }),
    ).toHaveProperty('checked', true)
  })

  it('says the assistant is unavailable without a keyring key', async () => {
    const { calls } = familyApi({ aiAvailable: false })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    expect(
      await screen.findByText(/L’assistant est indisponible sur ce serveur/),
    ).toBeTruthy()
    expect(calls.some(({ path }) => path === '/provider-credentials')).toBe(
      false,
    )
  })
})

describe('the conversations of a child', () => {
  const answer = {
    id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f302',
    role: 'ASSISTANT',
    content: 'Essaie de **poncer** dans le sens du fil.',
    status: 'COMPLETE',
    failure: null,
    inputTokens: null,
    outputTokens: null,
    createdAt: at,
    toolCalls: [],
  }
  const asked = {
    ...answer,
    id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f301',
    role: 'USER',
    content: 'Comment on lime ?',
  }
  const detail = (messages: unknown[]) => ({
    body: {
      id: conversationId,
      credentialId: keyId,
      model: 'claude-haiku-5-5',
      title: null,
      createdAt: at,
      updatedAt: at,
      messages,
    },
  })

  it('reads a session, then deletes it after a confirmation', async () => {
    let conversations = [{ id: conversationId, updatedAt: at }]
    const path = `/children/${child.id}/agent/conversations/${conversationId}`
    const { calls } = familyApi({
      routes: {
        [`GET /children/${child.id}/agent/conversations`]: () => ({
          body: conversations,
        }),
        [`GET ${path}`]: detail([asked, answer]),
        [`DELETE ${path}`]: () => {
          conversations = []
          return { status: 204 }
        },
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const card = await screen.findByRole('region', { name: 'Louve' })
    const read = await within(card).findByRole('button', {
      name: /^Lire la séance du /,
    })
    // Both parents may read it; Prométhée deletes it on its own.
    expect(
      within(card).getByText(
        'Toi et les autres parents liés à ton enfant pouvez la relire et la supprimer. Prométhée l’efface après environ 30 jours.',
      ),
    ).toBeTruthy()
    await userEvent.click(read)
    const reader = await screen.findByRole('dialog', { name: /^Séance du / })
    expect(await within(reader).findByText('poncer')).toBeTruthy()
    expect(within(reader).getByText('Comment on lime ?')).toBeTruthy()
    expect(within(reader).getByText('Louve')).toBeTruthy()
    await userEvent.click(
      within(reader).getByRole('button', { name: 'Fermer' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
      timeout: 5000,
    })

    await userEvent.click(
      within(card).getByRole('button', { name: 'Supprimer' }),
    )
    let dialog = await screen.findByRole('dialog', {
      name: 'Supprimer cette conversation ?',
    })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Annuler' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
      timeout: 5000,
    })
    expect(calls.some(({ method }) => method === 'DELETE')).toBe(false)

    await userEvent.click(
      within(card).getByRole('button', { name: 'Supprimer' }),
    )
    dialog = await screen.findByRole('dialog', {
      name: 'Supprimer cette conversation ?',
    })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Supprimer' }),
    )
    expect(
      await within(card).findByText('Conversation supprimée.'),
    ).toBeTruthy()
    expect(
      await within(card).findByText('Aucune conversation pour l’instant.'),
    ).toBeTruthy()
  })

  it(
    'tells an empty session and a failed deletion, and retries the reads',
    {
      timeout: 20_000,
    },
    async () => {
      const path = `/children/${child.id}/agent/conversations/${conversationId}`
      let lists = 0
      let reads = 0
      familyApi({
        routes: {
          [`GET /children/${child.id}/agent/conversations`]: () =>
            ++lists === 1
              ? apiError('DATABASE_UNAVAILABLE', 503)
              : { body: [{ id: conversationId, updatedAt: at }] },
          [`GET ${path}`]: () =>
            ++reads === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : detail([]),
          [`DELETE ${path}`]: apiError('FORBIDDEN', 403),
        },
      })
      await renderWithProviders(<FamilyPage userId={parent.id} />)
      const card = await screen.findByRole('region', { name: 'Louve' })
      await userEvent.click(
        await within(card).findByRole('button', { name: 'Réessayer' }),
      )
      await userEvent.click(
        await within(card).findByRole('button', {
          name: /^Lire la séance du /,
        }),
      )
      const reader = await screen.findByRole('dialog', { name: /^Séance du / })
      await userEvent.click(
        await within(reader).findByRole('button', { name: 'Réessayer' }),
      )
      expect(
        await within(reader).findByText(
          'Cette séance ne contient aucun message.',
        ),
      ).toBeTruthy()
      await userEvent.click(
        within(reader).getByRole('button', { name: 'Fermer' }),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
        timeout: 5000,
      })
      // Cancelling keeps the conversation.
      await userEvent.click(
        within(card).getByRole('button', { name: 'Supprimer' }),
      )
      await userEvent.click(
        within(
          await screen.findByRole('dialog', {
            name: 'Supprimer cette conversation ?',
          }),
        ).getByRole('button', { name: 'Annuler' }),
      )
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
        timeout: 5000,
      })
      await userEvent.click(
        within(card).getByRole('button', { name: 'Supprimer' }),
      )
      await userEvent.click(
        within(
          await screen.findByRole('dialog', {
            name: 'Supprimer cette conversation ?',
          }),
        ).getByRole('button', { name: 'Supprimer' }),
      )
      expect(
        await within(card).findByText('Cet accès est refusé.'),
      ).toBeTruthy()
    },
  )
})

describe('the parent code', () => {
  it('checks its shape and its confirmation, then saves it after the password', async () => {
    let confirmed = false
    let refusals = 1
    const { calls } = familyApi({
      routes: {
        'POST /auth/reconfirm': () => {
          confirmed = true
          return { body: { until: at } }
        },
        'PUT /me/parent-code': () => {
          if (!confirmed) return apiError('REAUTH_REQUIRED', 403)
          if (refusals-- > 0) return apiError('TOO_MANY_ATTEMPTS', 429)
          return { body: { set: true, setAt: at } }
        },
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const panel = await screen.findByRole('form', { name: 'Code parent' })
    expect(
      await within(panel).findByText('Aucun code choisi pour l’instant.'),
    ).toBeTruthy()
    const code = within(panel).getByLabelText(/^Nouveau code parent/)
    const again = within(panel).getByLabelText(/^Confirme le code/)
    expect(code.getAttribute('type')).toBe('password')
    expect(code.getAttribute('inputmode')).toBe('numeric')
    const save = within(panel).getByRole('button', {
      name: 'Enregistrer le code',
    })
    await userEvent.type(code, '123')
    await userEvent.type(again, '123')
    expect(save).toHaveProperty('disabled', true)
    await userEvent.type(code, '456')
    expect(
      within(panel).getByText('Les deux codes sont différents.'),
    ).toBeTruthy()
    expect(save).toHaveProperty('disabled', true)
    await userEvent.type(again, '456')
    await userEvent.click(save)

    const dialog = await screen.findByRole('dialog')
    expect(
      within(dialog).getByText(/Changer le code parent demande/),
    ).toBeTruthy()
    await userEvent.type(
      within(dialog).getByLabelText(/Mot de passe/),
      'secret',
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Confirmer' }),
    )
    expect(await within(panel).findByText(/Trop de tentatives/)).toBeTruthy()
    await userEvent.click(save)
    expect(
      await within(panel).findByText('Code parent enregistré.'),
    ).toBeTruthy()
    expect(within(panel).getByText(/^Code choisi le /)).toBeTruthy()
    expect((code as HTMLInputElement).value).toBe('')
    expect(calls.filter(({ method }) => method === 'PUT').at(-1)?.body).toEqual(
      { code: '123456' },
    )
  })

  it('cancels the password asked for the code', async () => {
    let reads = 0
    familyApi({
      routes: {
        'GET /me/parent-code': () =>
          ++reads === 1
            ? apiError('DATABASE_UNAVAILABLE', 503)
            : { body: { set: true, setAt: at } },
        'PUT /me/parent-code': apiError('REAUTH_REQUIRED', 403),
      },
    })
    await renderWithProviders(<FamilyPage userId={parent.id} />)
    const panel = await screen.findByRole('form', { name: 'Code parent' })
    await userEvent.click(
      await within(panel).findByRole('button', { name: 'Réessayer' }),
    )
    expect(await within(panel).findByText(/^Code choisi le /)).toBeTruthy()
    await userEvent.type(
      within(panel).getByLabelText(/^Nouveau code parent/),
      '24681357',
    )
    await userEvent.type(
      within(panel).getByLabelText(/^Confirme le code/),
      '24681357',
    )
    await userEvent.click(
      within(panel).getByRole('button', { name: 'Enregistrer le code' }),
    )
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Annuler' }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), {
      timeout: 5000,
    })
  })
})
