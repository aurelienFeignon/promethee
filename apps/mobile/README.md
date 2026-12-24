# Application mobile Prométhée

Client Android en React Native avec Expo SDK 58. Les décisions figurent dans `docs/adr/0004-mobile.md`, et l’exploitation dans la section « Application mobile » du README racine.

## Configuration

`EXPO_PUBLIC_API_URL` donne l’origine HTTPS du site qui sert `/api/v1`. Elle est lue au moment du bundle, depuis le shell ou depuis `apps/mobile/.env`, et n’a pas de valeur par défaut. Sans adresse valide, l’app affiche une erreur. En CI, elle vient de la variable de dépôt du même nom.

## Commandes

```sh
pnpm --filter @promethee/mobile typecheck
pnpm --filter @promethee/mobile test:coverage
pnpm --filter @promethee/mobile start
```

Les tests utilisent jest-expo et Testing Library. Les seuils de couverture figurent dans `jest.config.js`.

## APK de test

Le job `mobile` de GitHub Actions compile un APK release pour arm64 et le publie en artefact `promethee-android-apk`. Il est signé par une clé de test jetable, générée à chaque exécution : il sert aux essais familiaux et ne doit pas être diffusé publiquement.

Android refuse d’installer un APK signé par une autre clé par-dessus le précédent. Pour chaque nouvel APK de test :

1. désinstaller l’ancienne application, ce qui efface sa clé d’appareil ;
2. sur le site, dans « Mon compte » › « Appareils connectés », révoquer l’ancien appareil ;
3. installer le nouvel APK et reconnecter l’appareil.

**Point ouvert** : une clé de signature stable, conservée en secret GitHub, permettrait les mises à jour sans désinstallation. Elle reste à décider par Aurélien.
