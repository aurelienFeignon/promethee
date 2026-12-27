import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { childrenKey } from '@promethee/api-client'
import type { Device } from '@promethee/api-client'
import { editCache, reads } from '../cache'
import { useExclusive } from '../exclusive'
import type { Learner } from '../learning/queries'

/**
 * Queries of « Mon compte », with the keys of the site
 * (`apps/web/src/features/auth`): the profile photo and the devices that
 * hold a key of the account.
 */
export const devicesKey = (userId: string) => ['devices', userId]

export function useProfilePhoto({ client, userId }: Learner, enabled = true) {
  return useQuery({
    queryKey: ['profile-photo', userId],
    ...reads('profile.photo'),
    enabled,
    queryFn: ({ signal }) => client.getProfilePhoto(signal),
  })
}

/**
 * The children of an adult, as « Famille et droits » lists them; read by
 * an adult only (`enabled`), never kept on the phone.
 */
export function useChildren({ client, userId }: Learner, enabled = true) {
  return useQuery({
    queryKey: childrenKey(userId),
    queryFn: ({ signal }) => client.listChildren(signal),
    enabled,
  })
}

export function useDevices({ client, userId }: Learner) {
  return useQuery({
    queryKey: devicesKey(userId),
    queryFn: ({ signal }) => client.listDevices(signal),
  })
}

/**
 * Revokes another device. It leaves the list at once; a failure, such as
 * a device already revoked elsewhere, reads the list again, as the site.
 */
export function useRevokeDevice({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  const queryKey = devicesKey(userId)
  return useExclusive(
    useMutation({
      mutationFn: async (device: Device) => {
        await client.revokeDevice(device.id)
        return device
      },
      onSuccess: ({ id }) =>
        editCache<Device[]>(queryClient, queryKey, (devices) =>
          devices?.filter((device) => device.id !== id),
        ),
      onError: () => queryClient.invalidateQueries({ queryKey }),
    }),
  )
}
